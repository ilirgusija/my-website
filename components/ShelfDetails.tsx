// Small touches on the shelf: highlight flags, the reading ribbon and year marks.
// Positions come from lib/shelf, measured from the front cover.

import { Box, Flex, Text } from "@chakra-ui/react";
import React from "react";
import type { Flag } from "../lib/shelf";

const RIBBON = "#A3243A";

// On the desktop shelf the spine faces you and the front cover is its right edge.
const fromLeft = (at: number) => `${(1 - at) * 100}%`;

interface SpineDetailsProps {
    flags: Flag[];
    ribbon: number | null;
    hidden: boolean;
}

/** Flags poking out of the top of an upright book, and the ribbon hanging from the bottom. */
export function SpineDetails({ flags, ribbon, hidden }: SpineDetailsProps) {
    if (flags.length === 0 && ribbon === null) return null;
    return (
        <Box
            position="absolute"
            inset={0}
            pointerEvents="none"
            opacity={hidden ? 0 : 1}
            transition="opacity 200ms"
            aria-hidden
        >
            {flags.map((f, i) => (
                <Box
                    key={i}
                    position="absolute"
                    bottom="100%"
                    left={fromLeft(f.at)}
                    transform="translateX(-50%)"
                    width="5px"
                    height="7px"
                    bg={f.colour}
                    borderTopRadius="1px"
                    boxShadow="0 -1px 2px rgba(0,0,0,0.15)"
                />
            ))}
            {ribbon !== null && (
                <Box
                    position="absolute"
                    top="100%"
                    left={fromLeft(ribbon)}
                    transform="translateX(-50%)"
                    width="6px"
                    height="16px"
                    bg={RIBBON}
                    clipPath="polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)"
                />
            )}
        </Box>
    );
}

/** Marks where a year's books start: a hairline with the year set small beneath it. */
export function YearMark({ year, height }: { year: string; height: number }) {
    return (
        <Flex
            alignSelf="flex-end"
            direction="column"
            align="center"
            justify="flex-end"
            gap="10px"
            flexShrink={0}
            height={`${height}px`}
            px="6px"
            aria-label={`Books read in ${year}`}
        >
            <Box flex={1} width="1px" bg="border.subtle" />
            <Text
                as="span"
                fontSize="11px"
                letterSpacing="0.16em"
                color="text.muted"
                lineHeight="1"
                userSelect="none"
                style={{
                    writingMode: "vertical-rl",
                    transform: "rotate(180deg)",
                    fontVariantNumeric: "oldstyle-nums",
                }}
            >
                {year}
            </Text>
        </Flex>
    );
}

/**
 * The phone stack: books lie flat, spine towards you, front cover up. Flags poke
 * out of the top of the book (the left end) and the ribbon out of the bottom (right).
 */
export function StackDetails({ flags, ribbon, hidden }: SpineDetailsProps) {
    if (hidden || (flags.length === 0 && ribbon === null)) return null;
    return (
        <Box position="absolute" inset={0} pointerEvents="none" aria-hidden>
            {flags.map((f, i) => (
                <Box
                    key={i}
                    position="absolute"
                    right="100%"
                    top={`${f.at * 100}%`}
                    transform="translateY(-50%)"
                    width="7px"
                    height="4px"
                    bg={f.colour}
                    borderLeftRadius="1px"
                />
            ))}
            {ribbon !== null && (
                <Box
                    position="absolute"
                    left="100%"
                    top={`${ribbon * 100}%`}
                    transform="translateY(-50%)"
                    width="13px"
                    height="5px"
                    bg={RIBBON}
                    clipPath="polygon(0 0, 100% 0, 72% 50%, 100% 100%, 0 100%)"
                />
            )}
        </Box>
    );
}

/** The phone stack's year mark: the year, set between two hairlines. */
export function StackYear({ year }: { year: string }) {
    return (
        <Flex align="center" gap={3} mt={3} mb={1} px="7%" aria-label={`Books read in ${year}`}>
            <Box flex={1} height="1px" bg="border.subtle" />
            <Text
                fontSize="11px"
                letterSpacing="0.16em"
                color="text.muted"
                lineHeight="1"
                sx={{ fontVariantNumeric: "oldstyle-nums" }}
            >
                {year}
            </Text>
            <Box flex={1} height="1px" bg="border.subtle" />
        </Flex>
    );
}
