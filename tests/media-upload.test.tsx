import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MediaUpload from '../components/shared/MediaUpload';

const actions = {
  addLabel: 'Add image',
  changeLabel: 'Change',
  removeLabel: 'Remove',
  onSelect: () => {},
  onRemove: () => {},
};

describe('MediaUpload', () => {
  it('hides the add tile for a populated single field and labels replace/delete actions', () => {
    const markup = renderToStaticMarkup(
      <MediaUpload
        {...actions}
        items={[{ key: 'cover', name: 'cover.webp', kind: 'image', src: '/cover.webp' }]}
        maxCount={1}
      />,
    );

    expect(markup).toContain('aria-label="Change: cover.webp"');
    expect(markup).toContain('aria-label="Remove: cover.webp"');
    expect(markup).toContain('end-1 top-1');
    expect(markup).not.toContain('data-media-add');
    expect(markup.match(/type="button"/g)).toHaveLength(2);
  });

  it('renders video and file tiles alongside a same-ratio add tile', () => {
    const markup = renderToStaticMarkup(
      <MediaUpload
        {...actions}
        items={[
          { key: 'clip', name: 'clip.mp4', kind: 'video', src: '/clip.mp4' },
          { key: 'guide', name: 'guide.pdf', kind: 'file' },
        ]}
        multiple
        maxCount={3}
        aspectRatio='16 / 9'
      />,
    );

    expect(markup).toContain('<video');
    expect(markup).toContain('clip.mp4');
    expect(markup).toContain('guide.pdf');
    expect(markup).toContain('data-media-add="true"');
    expect(markup).toContain('aria-label="Add image"');
    expect([...markup.matchAll(/<button\b[^>]*>/g)].every(([button]) => button.includes('type="button"'))).toBe(true);
  });
});
