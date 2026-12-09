'use client';

import { useEffect } from 'react';

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Link as LinkIcon,
  List,
  ListOrdered,
  Type,
  Unlink,
} from 'lucide-react';
import { useFormContext } from 'react-hook-form';

import { FormField, FormLabel, FormMessage } from '@/components/ui/form';
import { toast } from '@/lib/toast';

import Color from '@tiptap/extension-color';
import FontFamily from '@tiptap/extension-font-family';
import Heading from '@tiptap/extension-heading';
import Link from '@tiptap/extension-link';
import TextAlign from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

/* ─────────────────────────────────────────────────────────────────────────────
   Constants
───────────────────────────────────────────────────────────────────────────── */

const FONT_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
  // Arabic-optimised
  { label: 'Cairo – عربي', value: '"Cairo", sans-serif' },
  { label: 'Tajawal – عربي', value: '"Tajawal", sans-serif' },
  { label: 'Amiri – عربي', value: '"Amiri", serif' },
] as const;

const HEADING_OPTIONS = [
  { label: 'Normal', value: 'paragraph' },
  { label: 'Heading 1', value: 'h1' },
  { label: 'Heading 2', value: 'h2' },
  { label: 'Heading 3', value: 'h3' },
] as const;

/* ─────────────────────────────────────────────────────────────────────────────
   Helpers
───────────────────────────────────────────────────────────────────────────── */

const isEmptyHTML = (html: string) =>
  !html ||
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, '')
    .trim() === '';

const normalizeAndValidateUrl = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
};

/* ─────────────────────────────────────────────────────────────────────────────
   Sub-components
───────────────────────────────────────────────────────────────────────────── */

interface ToolbarBtnProps {
  active?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}

const ToolbarBtn = ({ active, onClick, title, children }: ToolbarBtnProps) => (
  <button
    type='button'
    title={title}
    onMouseDown={(e) => {
      e.preventDefault();
      onClick();
    }}
    className={`rte-btn${active ? 'rte-btn--on' : ''}`}
  >
    {children}
  </button>
);

interface ToolbarSelectProps {
  value: string;
  onChange: (v: string) => void;
  options: readonly { label: string; value: string }[];
  title: string;
  style?: React.CSSProperties;
}

const ToolbarSelect = ({ value, onChange, options, title, style }: ToolbarSelectProps) => (
  <div
    className='rte-sel-wrap'
    style={style}
  >
    <select
      title={title}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onMouseDown={(e) => e.stopPropagation()}
      className='rte-sel'
    >
      {options.map((o) => (
        <option
          key={o.value}
          value={o.value}
        >
          {o.label}
        </option>
      ))}
    </select>
    <ChevronDown
      size={11}
      className='rte-sel-icon'
      aria-hidden
    />
  </div>
);

/* ─────────────────────────────────────────────────────────────────────────────
   Toolbar
───────────────────────────────────────────────────────────────────────────── */

const Toolbar = ({ editor }: { editor: ReturnType<typeof useEditor> }) => {
  if (!editor) return null;

  const headingValue: string = (() => {
    if (editor.isActive('heading', { level: 1 })) return 'h1';
    if (editor.isActive('heading', { level: 2 })) return 'h2';
    if (editor.isActive('heading', { level: 3 })) return 'h3';
    return 'paragraph';
  })();

  const fontValue =
    FONT_OPTIONS.find((f) => f.value && editor.isActive('textStyle', { fontFamily: f.value }))
      ?.value ?? '';

  // Read the actual textAlign attribute from the node at cursor position.
  // Using isActive({ textAlign: 'left' }) is unreliable because TipTap also
  // returns true for the default alignment (left) even when no alignment is
  // explicitly set, which causes the wrong button to appear active.
  const activeAlign = (() => {
    const { $from } = editor.state.selection;
    // Walk up from the deepest node to find the first node with textAlign set
    for (let depth = $from.depth; depth >= 0; depth--) {
      const node = $from.node(depth);
      if (node?.attrs?.textAlign) return node.attrs.textAlign as string;
    }
    return null; // nothing explicitly set
  })();

  const handleHeading = (val: string) => {
    if (val === 'paragraph') {
      editor.chain().focus().setParagraph().run();
    } else {
      const lvl = parseInt(val.replace('h', ''), 10) as 1 | 2 | 3;
      editor.chain().focus().toggleHeading({ level: lvl }).run();
    }
  };

  const handleFont = (val: string) => {
    if (!val) editor.chain().focus().unsetFontFamily().run();
    else editor.chain().focus().setFontFamily(val).run();
  };

  const setLink = () => {
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('URL', previousUrl);

    // cancelled
    if (url === null) {
      return;
    }

    // empty
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    const validatedUrl = normalizeAndValidateUrl(url);
    if (!validatedUrl) {
      toast.error('Invalid URL protocol. Only HTTP, HTTPS, mailto, and tel are permitted.');
      return;
    }

    // update link
    editor.chain().focus().extendMarkRange('link').setLink({ href: validatedUrl }).run();
  };

  return (
    <div
      className='rte-toolbar'
      role='toolbar'
      aria-label='Editor toolbar'
    >
      {/* Style */}
      <div className='rte-group'>
        <Type
          size={13}
          className='rte-group-icon'
          aria-hidden
        />
        <ToolbarSelect
          title='Text style'
          value={headingValue}
          onChange={handleHeading}
          options={HEADING_OPTIONS}
          style={{ minWidth: 115 }}
        />
      </div>

      <span className='rte-div' />

      {/* Font */}
      <div className='rte-group'>
        <ToolbarSelect
          title='Font family'
          value={fontValue}
          onChange={handleFont}
          options={FONT_OPTIONS}
          style={{ minWidth: 150 }}
        />
      </div>

      <span className='rte-div' />

      {/* Bold & Link */}
      <div className='rte-group'>
        <ToolbarBtn
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title='Bold (Ctrl+B)'
        >
          <Bold size={14} />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('link')}
          onClick={setLink}
          title='Add Link'
        >
          <LinkIcon size={14} />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().unsetLink().run()}
          title='Remove Link'
        >
          <Unlink size={14} />
        </ToolbarBtn>
      </div>

      <span className='rte-div' />

      {/* Alignment */}
      <div className='rte-group'>
        <ToolbarBtn
          active={activeAlign === 'left'}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          title='Align left'
        >
          <AlignLeft size={14} />
        </ToolbarBtn>
        <ToolbarBtn
          active={activeAlign === 'center'}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          title='Align center'
        >
          <AlignCenter size={14} />
        </ToolbarBtn>
        <ToolbarBtn
          active={activeAlign === 'right'}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          title='Align right  (RTL / Arabic)'
        >
          <AlignRight size={14} />
        </ToolbarBtn>
      </div>

      <span className='rte-div' />

      {/* Lists */}
      <div className='rte-group'>
        <ToolbarBtn
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title='Bullet list'
        >
          <List size={14} />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title='Ordered list'
        >
          <ListOrdered size={14} />
        </ToolbarBtn>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────────────────────
   Inner editor (hooks must live here, not inside a render-prop callback)
───────────────────────────────────────────────────────────────────────────── */

interface EditorCoreProps {
  value: string;
  onChange: (html: string) => void;
  onContentChange?: () => void;
  placeholder: string;
  minHeight: number;
}

const EditorCore = ({
  value,
  onChange,
  onContentChange,
  placeholder,
  minHeight,
}: EditorCoreProps) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false, // controlled by extension below
      }),
      Heading.configure({ levels: [1, 2, 3] }),
      TextStyle,
      FontFamily,
      Color,
      Link.configure({
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        validate: (href) => Boolean(normalizeAndValidateUrl(href)),
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph', 'listItem'],
        alignments: ['left', 'center', 'right'],
        defaultAlignment: 'left',
      }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        class: 'rte-tiptap',
        'data-placeholder': placeholder,
        spellcheck: 'true',
      },
    },
    onUpdate({ editor }) {
      const html = editor.getHTML();
      onChange(isEmptyHTML(html) ? '' : html);
      onContentChange?.();
    },
  });

  // Sync when the form resets or loads existing data
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const incoming = value || '';
    if (editor.getHTML() !== incoming) {
      editor.commands.setContent(incoming, { emitUpdate: false });
    }
  }, [value, editor]);

  const wordCount = editor ? editor.getText().trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <div className='rte-wrapper'>
      <Toolbar editor={editor} />

      {/* Content area */}
      <div
        className='rte-content'
        style={{ minHeight }}
        onClick={() => editor?.commands.focus()}
      >
        <EditorContent editor={editor} />
      </div>

      {/* Status bar */}
      <div className='rte-statusbar'>
        <span>
          {wordCount} word{wordCount !== 1 ? 's' : ''}
        </span>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────────────────────
   Public component
───────────────────────────────────────────────────────────────────────────── */

interface CustomRichTextProps {
  name: string;
  label?: string;
  onContentChange?: () => void;
  placeholder?: string;
  minHeight?: number;
}

const CustomRichText = ({
  name,
  label,
  onContentChange,
  placeholder = 'Start typing…',
  minHeight = 320,
}: CustomRichTextProps) => {
  const { control } = useFormContext();

  return (
    <>
      {/* Arabic Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&family=Tajawal:wght@400;700&family=Amiri:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;700&display=swap');

        /* ══ Wrapper ══════════════════════════════════════════════════════ */
        .rte-wrapper {
          border: 1.5px solid hsl(var(--border));
          border-radius: 10px;
          overflow: hidden;
          background: hsl(var(--background));
          box-shadow: 0 1px 4px rgba(0,0,0,.07);
          transition: box-shadow .18s ease, border-color .18s ease;
        }
        .rte-wrapper:focus-within {
          border-color: hsl(var(--primary));
          box-shadow: 0 0 0 3px hsl(var(--primary) / .13);
        }

        /* ══ Toolbar ══════════════════════════════════════════════════════ */
        .rte-toolbar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 2px;
          padding: 6px 10px;
          background: hsl(var(--muted));
          border-bottom: 1px solid hsl(var(--border));
          user-select: none;
        }
        .rte-group {
          display: flex;
          align-items: center;
          gap: 2px;
        }
        .rte-group-icon {
          color: hsl(var(--muted-foreground));
          margin-right: 2px;
        }
        .rte-div {
          display: inline-block;
          width: 1px;
          height: 20px;
          background: hsl(var(--border));
          margin: 0 5px;
          flex-shrink: 0;
        }

        /* ══ Toolbar button ═══════════════════════════════════════════════ */
        .rte-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          border-radius: 6px;
          border: none;
          background: transparent;
          color: hsl(var(--foreground));
          cursor: pointer;
          transition: background .13s, color .13s;
        }
        .rte-btn:hover {
          background: hsl(var(--accent));
          color: hsl(var(--accent-foreground));
        }
        .rte-btn--on {
          background: hsl(var(--primary) / .14);
          color: hsl(var(--primary));
        }

        /* ══ Toolbar select ═══════════════════════════════════════════════ */
        .rte-sel-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .rte-sel {
          appearance: none;
          -webkit-appearance: none;
          background: transparent;
          border: 1px solid hsl(var(--border));
          border-radius: 6px;
          padding: 3px 22px 3px 8px;
          font-size: 12.5px;
          height: 30px;
          color: hsl(var(--foreground));
          cursor: pointer;
          width: 100%;
          transition: border-color .13s;
        }
        .rte-sel:focus {
          outline: none;
          border-color: hsl(var(--primary));
        }
        .rte-sel-icon {
          position: absolute;
          right: 6px;
          pointer-events: none;
          color: hsl(var(--muted-foreground));
        }

        /* ══ Content area ═════════════════════════════════════════════════ */
        .rte-content {
          padding: 18px 24px;
          cursor: text;
          overflow-y: auto;
        }

        /* ══ TipTap editor ════════════════════════════════════════════════ */
        .rte-tiptap {
          outline: none;
          font-size: 15px;
          line-height: 1.8;
          color: hsl(var(--foreground));
        }

        /* Typography */
        .rte-tiptap h1 { font-size: 2em;   font-weight: 700; margin: .35em 0; line-height: 1.3; }
        .rte-tiptap h2 { font-size: 1.5em; font-weight: 700; margin: .35em 0; line-height: 1.35; }
        .rte-tiptap h3 { font-size: 1.2em; font-weight: 600; margin: .35em 0; line-height: 1.4; }
        .rte-tiptap p  { margin: .2em 0; }
        .rte-tiptap a  { color: hsl(var(--primary)); text-decoration: underline; cursor: pointer; }

        /* Lists — base */
        .rte-tiptap ul,
        .rte-tiptap ol  { padding-inline-start: 1.7em; margin: .4em 0; }
        .rte-tiptap ul  { list-style-type: disc; }
        .rte-tiptap ol  { list-style-type: decimal; }
        .rte-tiptap li  { margin: .15em 0; }
        .rte-tiptap li > p { margin: 0; }

        /* Placeholder */
        .rte-tiptap p.is-editor-empty:first-child::before {
          content: attr(data-placeholder);
          color: hsl(var(--muted-foreground));
          pointer-events: none;
          float: left;
          height: 0;
        }

        /* ── RTL / Arabic support ─────────────────────────────────────── */
        /* Any element with inline right-align becomes RTL */
        .rte-tiptap [style*="text-align: right"] {
          direction: rtl;
        }
        .rte-tiptap [style*="text-align: left"] {
          direction: ltr;
        }

        /* Lists: when a li is right-aligned, the bullet/number must move right.
           We set direction:rtl on the <li> so the marker follows the text side,
           then swap the padding so indentation stays visible on the right. */
        .rte-tiptap li[style*="text-align: right"] {
          direction: rtl;
        }
        /* Flip the list container's padding so the indent is on the right */
        .rte-tiptap ul:has(> li[style*="text-align: right"]),
        .rte-tiptap ol:has(> li[style*="text-align: right"]) {
          direction: rtl;
          padding-inline-start: 0;
          padding-inline-end: 1.7em;
        }
        /* Keep LTR lists unaffected when mixed */
        .rte-tiptap li[style*="text-align: left"] {
          direction: ltr;
        }

        /* ══ Status bar ═══════════════════════════════════════════════════ */
        .rte-statusbar {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          padding: 4px 14px;
          font-size: 11px;
          color: hsl(var(--muted-foreground));
          border-top: 1px solid hsl(var(--border));
          background: hsl(var(--muted));
        }
      `}</style>

      <FormField
        name={name}
        control={control}
        defaultValue=''
        render={({ field: { onChange, value } }) => (
          <div className='flex flex-col gap-1.5'>
            {label && <FormLabel>{label}</FormLabel>}

            <EditorCore
              value={value}
              onChange={onChange}
              onContentChange={onContentChange}
              placeholder={placeholder}
              minHeight={minHeight}
            />

            <FormMessage />
          </div>
        )}
      />
    </>
  );
};

export default CustomRichText;
