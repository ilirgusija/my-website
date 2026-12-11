import { Badge, Box, Button, Icon, Link, Text, TextProps, Wrap, WrapItem } from "@chakra-ui/react";
import { Fragment } from "react";
import { FiExternalLink, FiFileText, FiGlobe } from "react-icons/fi";
import { arxivAbsUrl, arxivHtmlUrl, arxivPdfUrl } from "../../lib/arxiv";
import { doiUrl } from "../../lib/crossref";
import type { Paper, PaperStatus } from "../../lib/papers";

const OWNER = "Ilir Gusija";

export const STATUS: Record<PaperStatus, { label: string; scheme: string }> = {
  preprint: { label: "Preprint", scheme: "orange" },
  "under-review": { label: "Under review", scheme: "yellow" },
  published: { label: "Published", scheme: "green" },
};

export function formatDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function StatusBadge({ paper }: { paper: Paper }) {
  const s = STATUS[paper.status];
  return (
    <Badge colorScheme={s.scheme} variant="subtle" px={2} py={0.5} borderRadius="md">
      {s.label}
    </Badge>
  );
}

/** Journal or conference, on its own line (names like CDC's run long). */
export function Venue({ paper, ...rest }: { paper: Paper } & TextProps) {
  if (!paper.venue) return null;
  return (
    <Text fontStyle="italic" color="text.muted" {...rest}>
      {paper.venue}
    </Text>
  );
}

/** Author list with the site owner's name emphasised. */
export function Authors({ authors, ...rest }: { authors: string[] } & TextProps) {
  return (
    <Text color="text.muted" {...rest}>
      {authors.map((a, i) => (
        <Fragment key={a + i}>
          {i > 0 && (i === authors.length - 1 ? (authors.length > 2 ? ", and " : " and ") : ", ")}
          {a === OWNER ? (
            <Box as="span" color="text.primary" fontWeight="semibold">
              {a}
            </Box>
          ) : (
            a
          )}
        </Fragment>
      ))}
    </Text>
  );
}

/** "arXiv:2604.21693 [cs.RO] · v2 · Submitted Apr 23, 2026 · Revised Jun 2, 2026" */
export function ArxivLine({ paper, ...rest }: { paper: Paper } & TextProps) {
  const ax = paper.arxiv;
  if (!ax) return null;
  const parts: string[] = [];
  const submitted = formatDate(ax.published);
  const revised = formatDate(ax.updated);
  if (ax.version > 1) parts.push(`v${ax.version}`);
  if (submitted) parts.push(`Submitted ${submitted}`);
  if (revised && ax.version > 1 && revised !== submitted) parts.push(`Revised ${revised}`);
  return (
    <Text fontSize="sm" color="text.muted" {...rest}>
      <Link href={arxivAbsUrl(ax.id)} isExternal color="accent.link" fontWeight="medium">
        arXiv:{ax.id}
      </Link>
      {ax.primaryCategory && (
        <Box as="span" color="accent.sage">
          {" "}
          [{ax.primaryCategory}]
        </Box>
      )}
      {parts.length > 0 ? ` · ${parts.join(" · ")}` : ""}
    </Text>
  );
}

/** "DOI: 10.1109/CDC.2026.1234567 · Dec 2026" */
export function DoiLine({ paper, ...rest }: { paper: Paper } & TextProps) {
  if (!paper.doi) return null;
  const when = paper.arxiv ? null : formatPartialDate(paper.date);
  return (
    <Text fontSize="sm" color="text.muted" {...rest}>
      <Box as="span" color="accent.sage">
        DOI{" "}
      </Box>
      <Link href={doiUrl(paper.doi)} isExternal color="accent.link" fontWeight="medium">
        {paper.doi}
      </Link>
      {when ? ` · ${when}` : ""}
    </Text>
  );
}

/** "2026", "Dec 2026" or "Dec 3, 2026" depending on how much of the date is known. */
export function formatPartialDate(d?: string): string | null {
  if (!d) return null;
  const [y, m, day] = d.split("-");
  if (!m) return y;
  const dt = new Date(Date.UTC(+y, +m - 1, day ? +day : 1));
  if (isNaN(dt.getTime())) return y;
  return dt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    ...(day ? { day: "numeric" } : {}),
    timeZone: "UTC",
  });
}

const COPYRIGHT_TEXT: Record<NonNullable<Paper["copyright"]>, (year: string) => string> = {
  // IEEE's required notice for a posted accepted manuscript.
  ieee: (year) =>
    `© ${year} IEEE. Personal use of this material is permitted. Permission from IEEE must be obtained for all other uses, in any current or future media, including reprinting/republishing this material for advertising or promotional purposes, creating new collective works, for resale or redistribution to servers or lists, or reuse of any copyrighted component of this work in other works.`,
};

/** Publisher notice shown next to a self-hosted accepted manuscript. */
export function CopyrightNotice({ paper, ...rest }: { paper: Paper } & TextProps) {
  if (!paper.copyright || !paper.pdf) return null;
  const year = paper.date?.slice(0, 4) ?? String(new Date().getUTCFullYear());
  return (
    <Text fontSize="xs" color="text.muted" lineHeight="short" {...rest}>
      The PDF here is the accepted version of the paper.{" "}
      {paper.doi && (
        <>
          The published version is at{" "}
          <Link href={doiUrl(paper.doi)} isExternal color="accent.link">
            doi.org/{paper.doi}
          </Link>
          .{" "}
        </>
      )}
      {COPYRIGHT_TEXT[paper.copyright](year)}
    </Text>
  );
}

interface LinkSpec {
  label: string;
  href: string;
  icon: typeof FiExternalLink;
}

export function PaperLinks({ paper, size = "sm" }: { paper: Paper; size?: "sm" | "md" }) {
  const ax = paper.arxiv;
  const links: LinkSpec[] = [];
  // The published version comes first when there is one.
  if (paper.doi) links.push({ label: "Published version", href: doiUrl(paper.doi), icon: FiExternalLink });
  if (ax) links.push({ label: "arXiv", href: arxivAbsUrl(ax.id), icon: FiExternalLink });
  if (paper.pdf)
    links.push({
      label: paper.copyright ? "Accepted version (PDF)" : "PDF",
      href: paper.pdf,
      icon: FiFileText,
    });
  else if (ax) links.push({ label: "PDF", href: arxivPdfUrl(ax.id), icon: FiFileText });
  if (ax) links.push({ label: "HTML", href: arxivHtmlUrl(ax.id), icon: FiGlobe });

  return (
    <Wrap spacing={2}>
      {links.map((l, i) => (
        <WrapItem key={l.label}>
          <Button
            as="a"
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            size={size}
            variant={i === 0 ? "solid" : "outline"}
            leftIcon={<Icon as={l.icon} />}
          >
            {l.label}
          </Button>
        </WrapItem>
      ))}
    </Wrap>
  );
}
