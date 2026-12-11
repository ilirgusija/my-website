import {
  Box,
  VStack,
  HStack,
  Text,
  Heading,
  Badge,
  Link,
  Icon,
  Button,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import { Research } from "../lib/research";
import { FiFileText, FiClock, FiInfo } from "react-icons/fi";
import { PDFPreview } from "./PDFPreview";

interface ResearchPreviewProps {
  research: Research;
}

function getStatusColor(status: Research["status"]): string {
  switch (status) {
    case "published":
      return "green";
    case "submitted":
      return "yellow";
    case "in-progress":
      return "orange";
    default:
      return "gray";
  }
}

function getStatusLabel(status: Research["status"]): string {
  switch (status) {
    case "published":
      return "Published";
    case "submitted":
      return "Submitted";
    case "in-progress":
      return "Work in Progress";
    default:
      return status;
  }
}

function formatDate(dateString?: string): string {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function ResearchPreview({ research }: ResearchPreviewProps) {
  const isInProgress = research.status === "in-progress";

  return (
    <Box
      borderWidth="1px"
      borderColor="border.subtle"
      borderRadius="lg"
      p={{ base: 4, md: 6 }}
      _hover={{ shadow: "md", borderColor: "accent.link" }}
      transition="all 0.2s"
      bg="bg.surface"
      position="relative"
    >
      {isInProgress && (
        <Alert status="info" mb={4} borderRadius="md" fontSize="sm">
          <AlertIcon />
          This is ongoing research work. Results and conclusions may change as the work progresses.
        </Alert>
      )}

      <VStack align="stretch" spacing={4}>
        {/* Header */}
        <VStack align="stretch" spacing={2}>
          <VStack align="stretch" spacing={2} display={{ base: "flex", md: "none" }}>
            {/* Mobile: Stack title and badge vertically */}
            <Heading size="md">
              {research.title}
            </Heading>
            <Badge 
              colorScheme={getStatusColor(research.status)} 
              fontSize="sm" 
              px={2} 
              py={1}
              alignSelf="flex-start"
            >
              {getStatusLabel(research.status)}
            </Badge>
          </VStack>
          <HStack justify="space-between" align="flex-start" display={{ base: "none", md: "flex" }}>
            {/* Desktop: Show title and badge side by side */}
            <Heading size="md" flex={1}>
              {research.title}
            </Heading>
            <Badge colorScheme={getStatusColor(research.status)} fontSize="sm" px={2} py={1}>
              {getStatusLabel(research.status)}
            </Badge>
          </HStack>

          <Text fontSize="sm" color="text.muted" fontStyle="italic">
            {(research.authors ?? []).join(", ")}
          </Text>
        </VStack>

        {/* Abstract */}
        <Text fontSize="sm" color="text.primary" noOfLines={3} lineHeight="tall">
          {research.abstract ?? ""}
        </Text>

        {/* PDF Preview */}
        {research.pdfUrl && (
          <Box mt={2}>
            <Text fontSize="xs" color="text.muted" mb={2} fontWeight="medium">
              Preview
            </Text>
            <PDFPreview
              pdfUrl={research.pdfUrl}
              title={research.title}
              height={{ base: "250px", md: "300px" }}
            />
          </Box>
        )}

        {/* Footer */}
        <VStack align="stretch" spacing={3} pt={2} borderTopWidth="1px" borderColor="border.subtle">
          <HStack justify="space-between" flexWrap="wrap" spacing={4}>
            <HStack spacing={4} fontSize="xs" color="text.muted" flexWrap="wrap">
              {research.lastUpdated && (
                <HStack spacing={1}>
                  <Icon as={FiClock} boxSize={3} />
                  <Text>Updated {formatDate(research.lastUpdated)}</Text>
                </HStack>
              )}
              {research.arxivId && (
                <Link
                  href={`https://arxiv.org/abs/${research.arxivId}`}
                  isExternal
                  _hover={{ color: "accent.linkHover" }}
                >
                  <HStack spacing={1}>
                    <Icon as={FiInfo} boxSize={3} />
                    <Text>arXiv</Text>
                  </HStack>
                </Link>
              )}
            </HStack>

            {research.pdfUrl ? (
              <Button
                as={Link}
                href={research.pdfUrl.startsWith("/") 
                  ? `/api/research/pdf-proxy?url=${encodeURIComponent(research.pdfUrl)}`
                  : `/api/research/pdf-proxy?url=${encodeURIComponent(research.pdfUrl)}`}
                isExternal
                size="sm"
                colorScheme="orange"
                variant="outline"
                leftIcon={<Icon as={FiFileText} />}
              >
                View PDF
              </Button>
            ) : isInProgress ? (
              <Text fontSize="xs" color="text.muted" fontStyle="italic">
                PDF coming soon
              </Text>
            ) : null}
          </HStack>
        </VStack>
      </VStack>
    </Box>
  );
}
