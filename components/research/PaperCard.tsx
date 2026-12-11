import { Box, Heading, Link, Stack } from "@chakra-ui/react";
import NextLink from "next/link";
import { Paper, previewHref, previewPdf } from "../../lib/papers";
import { PdfFirstPage } from "./PdfFirstPage";
import { PaperAbstract } from "./PaperAbstract";
import {
  ArxivLine,
  Authors,
  CopyrightNotice,
  DoiLine,
  PaperLinks,
  StatusBadge,
  Venue,
} from "./PaperMeta";

export function PaperCard({ paper }: { paper: Paper }) {
  const href = `/research/${paper.slug}`;
  const pdf = previewPdf(paper);
  return (
    <Box
      as="article"
      borderWidth="1px"
      borderColor="border.subtle"
      borderRadius="lg"
      bg="bg.surface"
      p={{ base: 4, md: 6 }}
    >
      <Stack spacing={3}>
        <Box>
          <StatusBadge paper={paper} />
        </Box>
        <Heading as="h2" size="md" lineHeight="short">
          <Link as={NextLink} href={href} color="text.primary">
            {paper.title}
          </Link>
        </Heading>
        <Authors authors={paper.authors} fontSize="sm" />
        <Venue paper={paper} fontSize="sm" />
        <ArxivLine paper={paper} />
        <DoiLine paper={paper} />
        {/* Top of page 1: title, authors and abstract as typeset. */}
        {pdf && (
          <PdfFirstPage
            src={pdf}
            title={paper.title}
            href={previewHref(paper, false)}
            label={paper.pdf || !paper.arxiv ? "PDF" : `arXiv:${paper.arxiv.id}`}
            my={1}
          />
        )}
        {paper.abstract && <PaperAbstract text={paper.abstract} fontSize="sm" noOfLines={3} />}
        <Box>
          <Link as={NextLink} href={href} fontSize="sm" color="accent.link">
            {paper.abstract ? "Full abstract and citation" : "Details and citation"}
          </Link>
        </Box>
        <PaperLinks paper={paper} />
        <CopyrightNotice paper={paper} />
      </Stack>
    </Box>
  );
}
