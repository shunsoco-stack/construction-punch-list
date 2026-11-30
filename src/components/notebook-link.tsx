import Link from "next/link";
import type { ComponentProps } from "react";
import { isStaticNotebook } from "@/lib/routes";

type NotebookLinkProps = ComponentProps<"a"> & { href: string };

export default function NotebookLink({ href, ...props }: NotebookLinkProps) {
  if (isStaticNotebook) return <a href={href} {...props} />;
  return <Link href={href} {...props} />;
}
