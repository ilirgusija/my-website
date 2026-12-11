import { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import NextLink from "next/link";
import {
  Box,
  Button,
  Code,
  Container,
  Grid,
  Heading,
  Icon,
  Link,
  Stack,
  Text,
  useClipboard,
} from "@chakra-ui/react";
import { NextSeo } from "next-seo";
import { FiArrowLeft, FiCheck, FiCopy } from "react-icons/fi";
import Layout from "../../components/Layout";
import { ArxivFirstPage } from "../../components/research/ArxivFirstPage";
import { PaperAbstract } from "../../components/research/PaperAbstract";
import { ArxivLine, Authors, PaperLinks, StatusBadge } from "../../components/research/PaperMeta";
import { arxivAbsUrl, arxivPdfUrl } from "../../lib/arxiv";
import { getPaper, Paper, PAPERS } from "../../lib/papers";
import type { NextPageWithLayout } from "../_app";

interface PaperPageProps {
  paper: Paper;
}

function bibtex(p: Paper): string {
  const year = (p.published ?? "").slice(0, 4) || String(new Date().getFullYear());
  const surname = (p.authors[0] ?? "paper")
    .split(/\s+/)
    .pop()!
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  const word = p.title.toLowerCase().match(/[a-z]{3,}/)?.[0] ?? "";
  const fields: [string, string][] = [
    ["title", `{${p.title}}`],
    ["author", p.authors.join(" and ")],
    ["year", year],
    ["eprint", p.arxivId],
    ["archivePrefix", "arXiv"],
  ];
  if (p.primaryCategory) fields.push(["primaryClass", p.primaryCategory]);
  if (p.doi) fields.push(["doi", p.doi]);
  fields.push(["url", arxivAbsUrl(p.arxivId)]);
  const body = fields.map(([k, v]) => `  ${k} = {${v}}`).join(",\n");
  return `@misc{${surname}${year}${word},\n${body}\n}`;
}

const PaperPage: NextPageWithLayout<PaperPageProps> = ({ paper }) => {
  const cite = bibtex(paper);
  const { hasCopied, onCopy } = useClipboard(cite);

  return (
    <>
      <NextSeo title={paper.title} description={paper.abstract.slice(0, 300)} />
      <Head>
        {/* Google Scholar reads these. */}
        <meta name="citation_title" content={paper.title} />
        {paper.authors.map((a) => (
          <meta key={a} name="citation_author" content={a} />
        ))}
        {paper.published && (
          <meta
            name="citation_publication_date"
            content={paper.published.slice(0, 10).replace(/-/g, "/")}
          />
        )}
        <meta name="citation_arxiv_id" content={paper.arxivId} />
        <meta name="citation_pdf_url" content={arxivPdfUrl(paper.arxivId)} />
      </Head>
      <Container maxW="900px" px={{ base: 4, md: 6 }}>
        <Stack spacing={6} py={{ base: 4, md: 8 }}>
          <Link
            as={NextLink}
            href="/research"
            fontSize="sm"
            color="text.muted"
            display="inline-flex"
            alignItems="center"
            gap={1}
            alignSelf="flex-start"
          >
            <Icon as={FiArrowLeft} /> Research
          </Link>

          <Stack spacing={3}>
            <Box>
              <StatusBadge paper={paper} />
            </Box>
            <Heading as="h1" size="xl" lineHeight="short">
              {paper.title}
            </Heading>
            <Authors authors={paper.authors} fontSize="lg" />
            <ArxivLine paper={paper} />
            {paper.journalRef && (
              <Text fontSize="sm" color="text.muted">
                Journal reference: {paper.journalRef}
              </Text>
            )}
            {paper.comment && (
              <Text fontSize="sm" color="text.muted">
                {paper.comment}
              </Text>
            )}
            <Box pt={1}>
              <PaperLinks paper={paper} size="md" />
            </Box>
          </Stack>

          <Grid
            templateColumns={{ base: "1fr", md: "minmax(0, 1fr) 300px" }}
            gap={{ base: 6, md: 8 }}
            alignItems="start"
          >
            <Stack spacing={6} minW={0}>
              <Box>
                <Heading as="h2" size="md" mb={3}>
                  Abstract
                </Heading>
                <PaperAbstract text={paper.abstract} fontSize="md" />
              </Box>

              <Box>
                <Stack direction="row" justify="space-between" align="center" mb={2}>
                  <Heading as="h2" size="md">
                    Cite
                  </Heading>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={onCopy}
                    leftIcon={<Icon as={hasCopied ? FiCheck : FiCopy} />}
                  >
                    {hasCopied ? "Copied" : "Copy BibTeX"}
                  </Button>
                </Stack>
                <Code
                  as="pre"
                  display="block"
                  whiteSpace="pre-wrap"
                  wordBreak="break-word"
                  fontSize="xs"
                  p={4}
                  borderRadius="md"
                  bg="bg.surface"
                  color="text.primary"
                  borderWidth="1px"
                  borderColor="border.subtle"
                >
                  {cite}
                </Code>
              </Box>
            </Stack>

            <ArxivFirstPage
              arxivId={paper.arxivId}
              version={paper.version}
              title={paper.title}
              href={arxivPdfUrl(paper.arxivId)}
              full
              order={{ base: -1, md: 0 }}
              w="100%"
              maxW={{ base: "360px", md: "none" }}
              mx={{ base: "auto", md: 0 }}
            />
          </Grid>
        </Stack>
      </Container>
    </>
  );
};

PaperPage.getLayout = (page) => <Layout>{page}</Layout>;

export default PaperPage;

export const getStaticPaths: GetStaticPaths = async () => ({
  paths: PAPERS.map((p) => ({ params: { slug: p.slug } })),
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps<PaperPageProps> = async ({ params }) => {
  const paper = await getPaper(String(params?.slug ?? ""));
  if (!paper) return { notFound: true, revalidate: 3600 };
  return { props: { paper }, revalidate: 3600 };
};
