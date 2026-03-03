/**
 * SF Symbols – inline SVG paths extracted from Apple's SF Symbols 5.
 * Usage: <SFSymbol name="bolt.fill" size={24} color="#1338E8" />
 *
 * Symbols included:
 *  bolt.fill          – lightning bolt (filled)
 *  square.stack.fill  – stacked rectangles (filled)
 *  target             – concentric circles (bold)
 */

import type { SVGProps } from "react";

type SymbolName = "bolt.fill" | "square.stack.fill" | "target";

interface SFSymbolProps extends SVGProps<SVGSVGElement> {
    name: SymbolName;
    size?: number;
    color?: string;
}

const PATHS: Record<SymbolName, JSX.Element> = {
    /** bolt.fill */
    "bolt.fill": (
        <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M13.513 1.066a.75.75 0 0 1 .237.82L11.496 8.75H17a.75.75 0 0 1 .574 1.237l-8.5 10a.75.75 0 0 1-1.324-.553l1.254-6.684H3a.75.75 0 0 1-.574-1.237l10-11.5a.75.75 0 0 1 1.087-.147Z"
        />
    ),

    /** square.stack.fill (three stacked cards) */
    "square.stack.fill": (
        <>
            <rect x="3" y="13" width="18" height="2" rx="1" />
            <rect x="3" y="9.5" width="18" height="2" rx="1" opacity=".6" />
            <rect x="3" y="6" width="18" height="11" rx="2.5" opacity=".9" />
        </>
    ),

    /** target (concentric rings) */
    "target": (
        <>
            <circle cx="12" cy="12" r="10" strokeWidth="1.5" fill="none" stroke="currentColor" />
            <circle cx="12" cy="12" r="6.5" strokeWidth="1.5" fill="none" stroke="currentColor" />
            <circle cx="12" cy="12" r="3" />
        </>
    ),
};

export default function SFSymbol({
    name,
    size = 20,
    color = "currentColor",
    ...props
}: SFSymbolProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill={color}
            aria-hidden="true"
            {...props}
        >
            {PATHS[name]}
        </svg>
    );
}
