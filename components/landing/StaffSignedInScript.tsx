"use client";

import { useLayoutEffect } from "react";

const SCRIPT = `(function(){try{var signed=document.cookie.split("; ").some(function(part){return part.indexOf("rqm_staff_csrf=")===0;});document.documentElement.classList.toggle("rqm-staff-in",signed);}catch(e){}})();`;

function staffSignedIn() {
  return document.cookie.split("; ").some((part) => part.startsWith("rqm_staff_csrf="));
}

export function StaffSignedInScript({ nonce }: { nonce?: string }) {
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("rqm-staff-in", staffSignedIn());
  }, []);

  return (
    <script
      nonce={nonce}
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}
