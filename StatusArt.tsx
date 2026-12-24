import {
  Check,
  CookingPot,
  Bike,
  ShoppingBag,
  PartyPopper,
} from "lucide-react";
export function StatusArt({ step }: { step: number }) {
  const Icon = [ShoppingBag, CookingPot, Bike, PartyPopper][step];
  return (
    <div className="drawing" key={step} aria-hidden="true">
      <svg viewBox="0 0 200 140" fill="none" strokeLinecap="round">
        <circle cx="100" cy="70" r="56" fill="white" />
        <path
          d="M22 44h16m-8-8v16m133 45h14m-7-7v14"
          stroke="#6432f0"
          strokeWidth="4"
        />
        <path
          d="M57 10l5 10M32 88l-10 6m134-64 12-9"
          stroke="#ffb900"
          strokeWidth="6"
        />
        <circle cx="52" cy="115" r="4" fill="#ff795f" />
        <circle cx="177" cy="57" r="5" fill="#ff795f" />
        {step === 3 && (
          <path
            d="M15 65q16-10 5-16M150 117q3 15 14 5M124 9l5 9M75 126l-4 8"
            stroke="#7839f9"
            strokeWidth="5"
          />
        )}
      </svg>
      <Icon
        className="symbol"
        size={76}
        strokeWidth={1.75}
        fill={step === 2 ? "none" : "#ffda47"}
      />
      {step === 0 && <Check className="seal" size={34} />}
    </div>
  );
}
