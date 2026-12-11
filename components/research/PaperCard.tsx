import { Box, Grid, Heading, Link, Stack } from "@chakra-ui/react";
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
      <Grid
        templateColumns={{ base: "1fr", md: "minmax(0, 1fr) 260px" }}
        gap={{ base: 4, md: 6 }}
        alignItems="start"
      >
        <Stack spacing={3} minW={0}>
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
          <PaperAbstract text={paper.abstract} fontSize="sm" noOfLines={5} />
          <Box>
            <Link as={NextLink} href={href} fontSize="sm" color="accent.link">
              Full abstract and citation
            </Link>
          </Box>
          <PaperLinks paper={paper} />
        </Stack>
        <ArxivFirstPage
          arxivId={paper.arxivId}
          version={paper.version}
          title={paper.title}
          href={arxivAbsUrl(paper.arxivId)}
          order={{ base: -1, md: 0 }}
        />
      </Grid>
    </Box>
  );
}
