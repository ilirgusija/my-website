import { Badge, Box, Button, Icon, Link, Text, TextProps, Wrap, WrapItem } from "@chakra-ui/react";
import { Fragment } from "react";
import { FiExternalLink, FiFileText, FiGlobe } from "react-icons/fi";
import { arxivAbsUrl, arxivHtmlUrl, arxivPdfUrl } from "../../lib/arxiv";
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
      {paper.venue ? `${s.label} · ${paper.venue}` : s.label}
    </Badge>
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
  const parts: string[] = [];
  const submitted = formatDate(paper.published);
  const revised = formatDate(paper.updated);
  if (paper.version > 1) parts.push(`v${paper.version}`);
  if (submitted) parts.push(`Submitted ${submitted}`);
  if (revised && paper.version > 1 && revised !== submitted) parts.push(`Revised ${revised}`);
  return (
    <Text fontSize="sm" color="text.muted" {...rest}>
      <Link href={arxivAbsUrl(paper.arxivId)} isExternal color="accent.link" fontWeight="medium">
        arXiv:{paper.arxivId}
      </Link>
      {paper.primaryCategory && (
        <Box as="span" color="accent.sage">
          {" "}
          [{paper.primaryCategory}]
        </Box>
      )}
      {parts.length > 0 ? ` · ${parts.join(" · ")}` : ""}
    </Text>
  );
}

export function PaperLinks({ paper, size = "sm" }: { paper: Paper; size?: "sm" | "md" }) {
  return (
    <Wrap spacing={2}>
      <WrapItem>
        <Button
          as="a"
          href={arxivAbsUrl(paper.arxivId)}
          target="_blank"
          rel="noopener noreferrer"
          size={size}
          variant="solid"
          leftIcon={<Icon as={FiExternalLink} />}
        >
          arXiv
        </Button>
      </WrapItem>
      <WrapItem>
        <Button
          as="a"
          href={arxivPdfUrl(paper.arxivId)}
          target="_blank"
          rel="noopener noreferrer"
          size={size}
          variant="outline"
          leftIcon={<Icon as={FiFileText} />}
        >
          PDF
        </Button>
      </WrapItem>
      <WrapItem>
        <Button
          as="a"
          href={arxivHtmlUrl(paper.arxivId)}
          target="_blank"
          rel="noopener noreferrer"
          size={size}
          variant="outline"
          leftIcon={<Icon as={FiGlobe} />}
        >
          HTML
        </Button>
      </WrapItem>
    </Wrap>
  );
}
