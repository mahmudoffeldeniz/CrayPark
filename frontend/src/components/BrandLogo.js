import React from "react";
import "./BrandLogo.css";

export default function BrandLogo({ className = "" }) {
  return <span className={`cray-logo ${className}`} role="img" aria-label="Cray Park" />;
}
