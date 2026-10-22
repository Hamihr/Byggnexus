export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3" role="status" aria-live="polite">
      <div className="w-9 h-9 rounded-full border-[3px] border-line border-t-orange animate-spin" aria-hidden />
      <span className="text-[0.8125rem] text-steel">Laster …</span>
    </div>
  );
}
