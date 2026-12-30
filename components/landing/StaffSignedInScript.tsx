"use client";

const SCRIPT = `(function(){try{var signed=document.cookie.split("; ").some(function(part){return part.indexOf("rqm_staff_csrf=")===0;});document.documentElement.classList.toggle("rqm-staff-in",signed);}catch(e){}})();`;

export function StaffSignedInScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}
