import Link from "next/link";
import type { ReactNode } from "react";

// Renders the small Markdown subset used by blog posts: ## / ### headings, paragraphs,
// - and 1. lists, > blockquotes, | tables, **bold** and [links](/path).

export function slugify(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const key = `${keyPrefix}-${match.index}`;
    if (match[1]) nodes.push(<strong key={key}>{inline(match[1], key)}</strong>);
    else if (match[3].startsWith("/")) nodes.push(<Link key={key} href={match[3]}>{match[2]}</Link>);
    else nodes.push(<a key={key} href={match[3]} target="_blank" rel="noopener">{match[2]}</a>);
    last = pattern.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map(cell => cell.trim());

export function headings(markdown: string) {
  return markdown.split("\n").filter(line => line.startsWith("## ")).map(line => ({ id: slugify(line.slice(3)), text: line.slice(3) }));
}

export default function Markdown({ source }: { source: string }) {
  const lines = source.trim().split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = `b${i}`;
    if (!line.trim()) { i++; continue; }
    if (line.startsWith("### ")) { blocks.push(<h3 key={key}>{inline(line.slice(4), key)}</h3>); i++; continue; }
    if (line.startsWith("## ")) { blocks.push(<h2 key={key} id={slugify(line.slice(3))}>{inline(line.slice(3), key)}</h2>); i++; continue; }
    const group = (test: (value: string) => boolean) => {
      const items: string[] = [];
      while (i < lines.length && test(lines[i])) items.push(lines[i++]);
      return items;
    };
    if (line.startsWith("> ")) {
      const quote = group(value => value.startsWith("> ")).map(value => value.slice(2));
      blocks.push(<blockquote key={key}>{quote.map((text, n) => <p key={n}>{inline(text, `${key}-${n}`)}</p>)}</blockquote>);
    } else if (line.startsWith("- ")) {
      blocks.push(<ul key={key}>{group(value => value.startsWith("- ")).map((item, n) => <li key={n}>{inline(item.slice(2), `${key}-${n}`)}</li>)}</ul>);
    } else if (/^\d+\. /.test(line)) {
      blocks.push(<ol key={key}>{group(value => /^\d+\. /.test(value)).map((item, n) => <li key={n}>{inline(item.replace(/^\d+\. /, ""), `${key}-${n}`)}</li>)}</ol>);
    } else if (line.startsWith("|")) {
      const [head, , ...rows] = group(value => value.startsWith("|"));
      blocks.push(
        <div className="blog-table" key={key}>
          <table>
            <thead><tr>{cells(head).map((cell, n) => <th key={n}>{inline(cell, `${key}-h${n}`)}</th>)}</tr></thead>
            <tbody>{rows.map((row, r) => <tr key={r}>{cells(row).map((cell, n) => <td key={n}>{inline(cell, `${key}-${r}-${n}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
    } else {
      // Each remaining line is its own paragraph; posts are written one paragraph per line.
      blocks.push(<p key={key}>{inline(line, key)}</p>);
      i++;
    }
  }
  return <>{blocks}</>;
}
