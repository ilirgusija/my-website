import { Box, Heading, Link, Stack } from "@chakra-ui/react";
import NextLink from "next/link";
import { arxivAbsUrl } from "../../lib/arxiv";
import type { Paper } from "../../lib/papers";
import { ArxivFirstPage } from "./ArxivFirstPage";
import { PaperAbstract } from "./PaperAbstract";
import { ArxivLine, Authors, PaperLinks, StatusBadge } from "./PaperMeta";

export function PaperCard({ paper }: { paper: Paper }) {
  const href = `/research/${paper.slug}`;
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
        <ArxivLine paper={paper} />
        {/* Top of page 1: title, authors and abstract as typeset on arXiv. */}
        <ArxivFirstPage
          arxivId={paper.arxivId}
          version={paper.version}
          title={paper.title}
          href={arxivAbsUrl(paper.arxivId)}
          my={1}
        />
        <PaperAbstract text={paper.abstract} fontSize="sm" noOfLines={3} />
        <Box>
          <Link as={NextLink} href={href} fontSize="sm" color="accent.link">
            Full abstract and citation
          </Link>
        </Box>
        <PaperLinks paper={paper} />
      </Stack>
    </Box>
  );
}
