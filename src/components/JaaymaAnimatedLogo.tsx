"use client";

interface JaaymaAnimatedLogoProps {
  variant?: "home" | "explorer" | "light";
  height?: number;
  className?: string;
}

/**
 * Logo animé Jaaymaa basé sur public/jaayma-logo-anime.svg.
 * S'anime à chaque ouverture ou actualisation dans la barre de navigation.
 */
export default function JaaymaAnimatedLogo({
  variant = "home",
  height = 34,
  className = "",
}: JaaymaAnimatedLogoProps) {
  const width = Math.round((560 / 104) * height);

  // Couleurs adaptées au fond du header tout en gardant exactement l'animation du SVG
  const tileBg = variant === "explorer" ? "#0F1E3D" : "#FFC83D";
  const tileJ = variant === "explorer" ? "#FFC83D" : "#0F1E3D";
  const wordmarkStroke = variant === "home" ? "#FFFFFF" : "#0F1E3D";
  const dotColor = "#C8265A";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 560 104"
      width={width}
      height={height}
      role="img"
      aria-label="Jaaymaa"
      className={`shrink-0 ${className}`.trim()}
    >
      <style>{`
        .j-tile{transform-box:fill-box;transform-origin:center;animation:j-pop 4.2s cubic-bezier(.3,1.6,.5,1) 1 both}
        .j-tj{stroke-dasharray:100;animation:j-dtj 4.2s ease-in-out 1 both}
        .j-dA,.j-dB{transform-box:fill-box;transform-origin:50% 100%}
        .j-dA{animation:j-dropA 4.2s 1 both}
        .j-dB{animation:j-dropB 4.2s 1 both}
        .j-w0{stroke-dasharray:100;animation:j-dw0 4.2s ease-in-out 1 both}
        .j-w1{stroke-dasharray:100;animation:j-dw1 4.2s ease-in-out 1 both}
        .j-w2{stroke-dasharray:100;animation:j-dw2 4.2s ease-in-out 1 both}
        .j-w3{stroke-dasharray:100;animation:j-dw3 4.2s ease-in-out 1 both}
        .j-w4{stroke-dasharray:100;animation:j-dw4 4.2s ease-in-out 1 both}
        .j-w5{stroke-dasharray:100;animation:j-dw5 4.2s ease-in-out 1 both}
        .j-w6{stroke-dasharray:100;animation:j-dw6 4.2s ease-in-out 1 both}
        .j-w7{stroke-dasharray:100;animation:j-dw7 4.2s ease-in-out 1 both}
        .j-w8{stroke-dasharray:100;animation:j-dw8 4.2s ease-in-out 1 both}
        .j-w9{stroke-dasharray:100;animation:j-dw9 4.2s ease-in-out 1 both}
        .j-w10{stroke-dasharray:100;animation:j-dw10 4.2s ease-in-out 1 both}
        @keyframes j-pop{0%{transform:scale(0) rotate(-35deg)}14.29%,100%{transform:scale(1) rotate(0)}}
        @keyframes j-dtj{0%,10.71%{stroke-dashoffset:100}22.62%,100%{stroke-dashoffset:0}}
        @keyframes j-dropA{0%,21.43%{transform:translateY(-40px);opacity:0}28.57%{transform:translateY(0px) scale(1,1);opacity:1}30.0%{transform:translateY(0px) scale(1.3,0.7);opacity:1}33.33%{transform:translateY(-10px) scale(0.9,1.1);opacity:1}36.19%{transform:translateY(0px) scale(1.15,0.85);opacity:1}38.1%{transform:translateY(-3px) scale(1,1);opacity:1}40.0%,100%{transform:translateY(0px) scale(1,1);opacity:1}}
        @keyframes j-dropB{0%,71.43%{transform:translateY(-40px);opacity:0}78.57%{transform:translateY(0px) scale(1,1);opacity:1}80.0%{transform:translateY(0px) scale(1.3,0.7);opacity:1}83.33%{transform:translateY(-10px) scale(0.9,1.1);opacity:1}86.19%{transform:translateY(0px) scale(1.15,0.85);opacity:1}88.1%{transform:translateY(-3px) scale(1,1);opacity:1}90.0%,100%{transform:translateY(0px) scale(1,1);opacity:1}}
        @keyframes j-dw0{0%,30.95%{stroke-dashoffset:100}41.67%,100%{stroke-dashoffset:0}}
        @keyframes j-dw1{0%,34.29%{stroke-dashoffset:100}45.0%,100%{stroke-dashoffset:0}}
        @keyframes j-dw2{0%,37.62%{stroke-dashoffset:100}48.33%,100%{stroke-dashoffset:0}}
        @keyframes j-dw3{0%,40.95%{stroke-dashoffset:100}51.67%,100%{stroke-dashoffset:0}}
        @keyframes j-dw4{0%,44.29%{stroke-dashoffset:100}55.0%,100%{stroke-dashoffset:0}}
        @keyframes j-dw5{0%,47.62%{stroke-dashoffset:100}58.33%,100%{stroke-dashoffset:0}}
        @keyframes j-dw6{0%,50.95%{stroke-dashoffset:100}61.67%,100%{stroke-dashoffset:0}}
        @keyframes j-dw7{0%,54.29%{stroke-dashoffset:100}65.0%,100%{stroke-dashoffset:0}}
        @keyframes j-dw8{0%,57.62%{stroke-dashoffset:100}68.33%,100%{stroke-dashoffset:0}}
        @keyframes j-dw9{0%,60.95%{stroke-dashoffset:100}71.67%,100%{stroke-dashoffset:0}}
        @keyframes j-dw10{0%,64.29%{stroke-dashoffset:100}75.0%,100%{stroke-dashoffset:0}}
        @media (prefers-reduced-motion:reduce){.j-tile,.j-tj,.j-dA,.j-dB,.j-w0,.j-w1,.j-w2,.j-w3,.j-w4,.j-w5,.j-w6,.j-w7,.j-w8,.j-w9,.j-w10{animation:none!important;stroke-dashoffset:0!important;opacity:1!important}}
      `}</style>
      <g transform="translate(0 6) scale(.8)">
        <path
          className="j-tile"
          d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z"
          fill={tileBg}
        />
        <path
          className="j-tj"
          pathLength="100"
          d="M64 46V76C64 90 57 97 44 97"
          fill="none"
          stroke={tileJ}
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle className="j-dA" cx="64" cy="28" r="7.5" fill={dotColor} />
      </g>
      <g transform="translate(124 6)">
        <g
          stroke={wordmarkStroke}
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path className="j-w0" pathLength="100" d="M22 20V64C22 78 16 84 8 84" />
          <circle
            className="j-w1"
            pathLength="100"
            style={{ transformBox: "fill-box", transformOrigin: "center", transform: "rotate(-90deg)" }}
            cx="66"
            cy="40"
            r="20"
          />
          <path className="j-w2" pathLength="100" d="M86 20V60" />
          <circle
            className="j-w3"
            pathLength="100"
            style={{ transformBox: "fill-box", transformOrigin: "center", transform: "rotate(-90deg)" }}
            cx="130"
            cy="40"
            r="20"
          />
          <path className="j-w4" pathLength="100" d="M150 20V60" />
          <path
            className="j-w5"
            pathLength="100"
            d="M174 20V40A18 18 0 0 0 210 40M210 20V64C210 78 204 84 196 84"
          />
          <path
            className="j-w6"
            pathLength="100"
            d="M234 20V60M234 33A13 13 0 0 1 260 33V60M260 33A13 13 0 0 1 286 33V60"
          />
          <circle
            className="j-w7"
            pathLength="100"
            style={{ transformBox: "fill-box", transformOrigin: "center", transform: "rotate(-90deg)" }}
            cx="330"
            cy="40"
            r="20"
          />
          <path className="j-w8" pathLength="100" d="M350 20V60" />
          <circle
            className="j-w9"
            pathLength="100"
            style={{ transformBox: "fill-box", transformOrigin: "center", transform: "rotate(-90deg)" }}
            cx="390"
            cy="40"
            r="20"
          />
          <path className="j-w10" pathLength="100" d="M410 20V60" />
        </g>
        <circle className="j-dB" cx="22" cy="4" r="6.5" fill={dotColor} />
      </g>
    </svg>
  );
}
