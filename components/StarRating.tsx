import { Box, HStack, Icon, StackProps } from "@chakra-ui/react";
import React from "react";

const STAR_PATH =
    "M12 2.5l2.94 5.96 6.58.96-4.76 4.64 1.12 6.55L12 17.52l-5.88 3.09 1.12-6.55L2.48 9.42l6.58-.96L12 2.5z";

function Star({ fill, size }: { fill: number; size: string }) {
    return (
        <Box position="relative" w={size} h={size} flexShrink={0}>
            <Icon viewBox="0 0 24 24" boxSize={size} position="absolute" inset={0} color="border.subtle">
                <path d={STAR_PATH} fill="currentColor" />
            </Icon>
            {fill > 0 && (
                <Box position="absolute" top={0} left={0} h={size} w={`${fill * 100}%`} overflow="hidden">
                    <Icon viewBox="0 0 24 24" boxSize={size} color="accent.star" display="block">
                        <path d={STAR_PATH} fill="currentColor" />
                    </Icon>
                </Box>
            )}
        </Box>
    );
}

/** Ratings are stored out of 10 (the reading app's /5 doubled), so 7 shows as 3.5 stars. */
export function ratingOutOfFive(rating: number): number {
    return Math.round(rating) / 2;
}

export function formatRating(rating: number): string {
    return rating > 0 ? `${ratingOutOfFive(rating)}/5` : "Unrated";
}

interface StarRatingProps extends StackProps {
    rating: number;
    size?: string;
}

export function StarRating({ rating, size = "16px", ...rest }: StarRatingProps) {
    if (!rating || rating <= 0) return null;
    const stars = ratingOutOfFive(rating);
    return (
        <HStack spacing="2px" role="img" aria-label={`${stars} out of 5 stars`} {...rest}>
            {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} size={size} fill={Math.max(0, Math.min(1, stars - i))} />
            ))}
        </HStack>
    );
}
