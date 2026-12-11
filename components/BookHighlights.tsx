import { useState } from "react";
import { Box, Button, Heading, Stack, Text } from "@chakra-ui/react";
import type { Highlight } from "../lib/highlights";

const INITIAL_COUNT = 8;

export function BookHighlights({ highlights }: { highlights: Highlight[] }) {
    const [showAll, setShowAll] = useState(false);
    if (highlights.length === 0) return null;

    const shown = showAll ? highlights : highlights.slice(0, INITIAL_COUNT);
    return (
        <Stack spacing={4} mt={8}>
            <Heading size="md">Highlights</Heading>
            {shown.map((h) => (
                <Box
                    key={h.id}
                    as="blockquote"
                    borderLeftWidth="3px"
                    borderColor="text.muted"
                    pl={4}
                >
                    <Text whiteSpace="pre-line">{h.text}</Text>
                    {h.page && (
                        <Text color="text.muted" fontSize="sm" mt={1}>
                            p. {h.page}
                        </Text>
                    )}
                </Box>
            ))}
            {highlights.length > INITIAL_COUNT && (
                <Button
                    variant="link"
                    alignSelf="flex-start"
                    onClick={() => setShowAll((v) => !v)}
                >
                    {showAll ? "Show fewer" : `Show all ${highlights.length}`}
                </Button>
            )}
        </Stack>
    );
}
