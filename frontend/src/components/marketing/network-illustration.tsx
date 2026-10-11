/** Original schematic. Connections are conceptual, never fabricated businesses or distances. */
export function NetworkIllustration() {
  return <svg viewBox="0 0 600 480" role="img" aria-label="Businesses connected through supply, demand and local delivery" className="w-full">
    <defs><radialGradient id="network-light"><stop stopColor="#315575" stopOpacity=".65"/><stop offset="1" stopColor="#071629" stopOpacity="0"/></radialGradient><linearGradient id="network-card" x2="1" y2="1"><stop stopColor="#284460"/><stop offset="1" stopColor="#12273d"/></linearGradient></defs>
    <ellipse cx="310" cy="250" rx="290" ry="230" fill="url(#network-light)"/>
    <g fill="none" stroke="#7392af" strokeOpacity=".25"><path d="m60 280 270-155 230 133-270 156Z"/><path d="m60 240 270-155 230 133M60 320l270-155 230 133M130 360V190M230 418V132M330 393V89M430 336V145M530 279V203"/><ellipse cx="310" cy="265" rx="200" ry="110"/><ellipse cx="310" cy="265" rx="260" ry="152"/></g>
    <g fill="none" stroke="#b7dcff" strokeWidth="2" strokeDasharray="5 7"><path d="m145 208 160 100 155-130M305 308l-8-186"/></g>
    <g fill="#c7e4ff"><circle cx="145" cy="208" r="6"/><circle cx="305" cy="308" r="7"/><circle cx="460" cy="178" r="6"/><circle cx="297" cy="122" r="5"/></g>
    <g stroke="#9bbddb" strokeOpacity=".5" fill="url(#network-card)"><rect x="54" y="112" width="178" height="86" rx="18"/><rect x="353" y="80" width="181" height="86" rx="18"/><rect x="216" y="320" width="188" height="90" rx="18"/></g>
    <g fill="#eaf4ff" fontFamily="Inter, sans-serif"><text x="76" y="140" fontSize="10" letterSpacing="2" fill="#b5c8da">BUSINESS NETWORK</text><text x="76" y="171" fontSize="21">Supply available</text><text x="375" y="108" fontSize="10" letterSpacing="2" fill="#b5c8da">LOCAL MARKETPLACE</text><text x="375" y="140" fontSize="21">Demand posted</text><text x="238" y="348" fontSize="10" letterSpacing="2" fill="#b5c8da">LOCAL LOGISTICS</text><text x="238" y="380" fontSize="21">Keep it moving</text></g>
    <g transform="translate(272 223)" stroke="#c7e4ff" fill="#132f49" strokeWidth="2"><path d="m0 0 31-18L63 0v36L31 54 0 36Z"/><path d="m0 0 31 18L63 0M31 18v36M16-9l31 18"/></g>
    <text x="284" y="456" fill="#9fb8cd" fontFamily="Inter, sans-serif" fontSize="11" letterSpacing="4">MEERUT</text>
  </svg>;
}
