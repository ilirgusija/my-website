import { GetStaticPaths, GetStaticProps } from "next";
import Head from "next/head";
import NextLink from "next/link";
import {
  Box,
  Button,
  Code,
  Container,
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
import { PdfFirstPage } from "../../components/research/PdfFirstPage";
import { PaperAbstract } from "../../components/research/PaperAbstract";
import {
  ArxivLine,
  Authors,
  CopyrightNotice,
  DoiLine,
  PaperLinks,
  StatusBadge,
  Venue,
} from "../../components/research/PaperMeta";
import { arxivAbsUrl, arxivPdfUrl } from "../../lib/arxiv";
import { doiUrl } from "../../lib/crossref";
import { getPaper, Paper, PAPERS, previewHref, previewPdf } from "../../lib/papers";
import type { NextPageWithLayout } from "../_app";

interface PaperPageProps {
  paper: Paper;
}

const SITE = "https://ilirgusija.com";

function bibtex(p: Paper): string {
  const year =
    p.date?.slice(0, 4) || p.arxiv?.published?.slice(0, 4) || String(new Date().getFullYear());
  const surname = (p.authors[0] ?? "paper")
    .split(/\s+/)
    .pop()!
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  const word = p.title.toLowerCase().match(/[a-z]{3,}/)?.[0] ?? "";
  const fields: [string, string | undefined][] = [
    ["title", `{${p.title}}`],
    ["author", p.authors.join(" and ")],
  ];
  if (p.bibType === "inproceedings") fields.push(["booktitle", p.venue]);
  if (p.bibType === "article") {
    fields.push(["journal", p.venue], ["volume", p.volume], ["number", p.issue]);
  }
  if (p.bibType !== "misc") fields.push(["pages", p.pages?.replace(/-+/, "--")]);
  fields.push(["year", year]);
  if (p.arxiv) {
    fields.push(["eprint", p.arxiv.id], ["archivePrefix", "arXiv"]);
    fields.push(["primaryClass", p.arxiv.primaryCategory]);
  }
  fields.push(["doi", p.doi]);
  fields.push(["url", p.doi ? doiUrl(p.doi) : p.arxiv ? arxivAbsUrl(p.arxiv.id) : undefined]);
  const body = fields
    .filter((f): f is [string, string] => !!f[1])
    .map(([k, v]) => `  ${k} = {${v}}`)
    .join(",\n");
  return `@${p.bibType}{${surname}${year}${word},\n${body}\n}`;
}

const PaperPage: NextPageWithLayout<PaperPageProps> = ({ paper }) => {
  const cite = bibtex(paper);
  const { hasCopied, onCopy } = useClipboard(cite);
  const preview = previewPdf(paper);
  const pdfUrl = paper.pdf
    ? SITE + paper.pdf
    : paper.arxiv
      ? arxivPdfUrl(paper.arxiv.id)
      : null;

  return (
    <>
      <NextSeo title={paper.title} description={(paper.abstract || paper.title).slice(0, 300)} />
      <Head>
        {/* Google Scholar reads these. */}
        <meta name="citation_title" content={paper.title} />
        {paper.authors.map((a) => (
          <meta key={a} name="citation_author" content={a} />
        ))}
        {paper.date && (
          <meta
            name="citation_publication_date"
            content={paper.date.slice(0, 10).replace(/-/g, "/")}
          />
        )}
        {paper.venue && paper.bibType === "inproceedings" && (
          <meta name="citation_conference_title" content={paper.venue} />
        )}
        {paper.venue && paper.bibType === "article" && (
          <meta name="citation_journal_title" content={paper.venue} />
        )}
        {paper.doi && <meta name="citation_doi" content={paper.doi} />}
        {paper.arxiv && <meta name="citation_arxiv_id" content={paper.arxiv.id} />}
        {pdfUrl && <meta name="citation_pdf_url" content={pdfUrl} />}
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
            <Venue paper={paper} />
            <ArxivLine paper={paper} />
            <DoiLine paper={paper} />
            {paper.arxiv?.journalRef && (
              <Text fontSize="sm" color="text.muted">
                Journal reference: {paper.arxiv.journalRef}
              </Text>
            )}
            {paper.arxiv?.comment && (
              <Text fontSize="sm" color="text.muted">
                {paper.arxiv.comment}
              </Text>
            )}
            <Box pt={1}>
              <PaperLinks paper={paper} size="md" />
            </Box>
            <CopyrightNotice paper={paper} />
          </Stack>

          {paper.abstract && (
            <Box>
              <Heading as="h2" size="md" mb={3}>
                Abstract
              </Heading>
              <PaperAbstract text={paper.abstract} fontSize="md" />
            </Box>
          )}

          {preview && (
            <PdfFirstPage
              src={preview}
              title={paper.title}
              href={previewHref(paper, true)}
              label={paper.pdf || !paper.arxiv ? "PDF" : `arXiv:${paper.arxiv.id}`}
              full
              w="100%"
              maxW="420px"
            />
          )}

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
