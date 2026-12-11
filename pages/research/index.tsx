import { GetStaticProps } from "next";
import { Box, Container, Heading, Stack, Text } from "@chakra-ui/react";
import { NextSeo } from "next-seo";
import Layout from "../../components/Layout";
import { PaperCard } from "../../components/research/PaperCard";
import { getPapers, Paper } from "../../lib/papers";
import type { NextPageWithLayout } from "../_app";

interface ResearchPageProps {
  papers: Paper[];
}

const ResearchPage: NextPageWithLayout<ResearchPageProps> = ({ papers }) => {
  return (
    <>
      <NextSeo title="Research" description="Papers and preprints by Ilir Gusija" />
      <Container maxW="900px" px={{ base: 4, md: 6 }}>
        <Box mb={8}>
          <Heading size="xl" mb={2}>
            Research
          </Heading>
          <Text color="text.muted" mb={6}>
            Papers and preprints. Details and previews come straight from arXiv.
          </Text>
          {papers.length === 0 ? (
            <Text color="text.muted" fontStyle="italic">
              Nothing posted yet.
            </Text>
          ) : (
            <Stack spacing={6}>
              {papers.map((paper) => (
                <PaperCard key={paper.slug} paper={paper} />
              ))}
            </Stack>
          )}
        </Box>
      </Container>
    </>
  );
};

ResearchPage.getLayout = (page) => <Layout>{page}</Layout>;

export default ResearchPage;

export const getStaticProps: GetStaticProps<ResearchPageProps> = async () => {
  const papers = await getPapers();
  return {
    props: { papers },
    // arXiv metadata changes rarely; check hourly for new versions.
    revalidate: 3600,
  };
};
