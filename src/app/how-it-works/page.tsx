import { permanentRedirect } from "next/navigation";

/** "How it works" became the tutorial. */
export default function HowItWorks() {
  permanentRedirect("/tutorial");
}
