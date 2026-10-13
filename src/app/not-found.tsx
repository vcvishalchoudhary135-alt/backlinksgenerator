import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page Not Found",
};

export default function NotFound() {
  return (
    <div className="not-found">
      <span>404</span>
      <h1>That page has gone off-link.</h1>
      <p>Let’s get you back to something useful.</p>
      <Link className="button button-primary" href="/">Return home</Link>
    </div>
  );
}
