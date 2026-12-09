import { cn } from '@/lib/utils';
import { RefreshCw } from 'lucide-react';

type RefetchBtnProps = {
  refetchFn: () => void;
  isRefetching: boolean;
  className?: string;
};

export default function RefetchBtn({ refetchFn, isRefetching, className }: RefetchBtnProps) {
  return (
    <button
      onClick={refetchFn}
      disabled={isRefetching}
      type='button'
      className={cn('flex size-7 cursor-pointer items-center justify-center', className)}
    >
      <RefreshCw className='size-5' />
    </button>
  );
}
