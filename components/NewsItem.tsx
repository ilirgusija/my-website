import { Box, Text, Link, HStack, Icon } from "@chakra-ui/react";
import { NewsItem as NewsItemType } from "../lib/news";
import { formatDate } from "../lib/formatDate";
import { FiExternalLink } from "react-icons/fi";

interface NewsItemProps {
  item: NewsItemType;
}

export function NewsItem({ item }: NewsItemProps) {
  return (
    <Box>
      <HStack spacing={2} mb={1}>
        <Text fontSize="sm" color="text.muted">
          {formatDate(item.date)}
        </Text>
        <Text fontSize="sm" color="accent.sage" fontWeight="medium">
          {item.type}
        </Text>
      </HStack>
      <Text fontSize="md" fontWeight="semibold">
        {item.link ? (
          <Link href={item.link} isExternal>
            {item.title}
            <Icon as={FiExternalLink} ml={1} boxSize={3} display="inline" />
          </Link>
        ) : (
          item.title
        )}
      </Text>
      {item.description && (
        <Text fontSize="sm" color="text.muted" mt={1}>
          {item.description}
        </Text>
      )}
    </Box>
  );
}


