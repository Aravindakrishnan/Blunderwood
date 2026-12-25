import type { Metadata } from "next";
import { App } from "@/components/app";

export const metadata: Metadata = { title: "Your games, Blunderwood" };

export default function Page() {
  return <App />;
}
