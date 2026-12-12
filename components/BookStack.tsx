import { Box, Button, Flex, Heading, Image, Text } from "@chakra-ui/react";
import React from "react";
import { useRouter } from "next/router";
import { Book } from "../lib/books";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { StarRating } from "./StarRating";
import { PAPER_TEXTURE } from "./paperTexture";
import { readStatus, spineTitle } from "../lib/bookText";
import { BookHighlights } from "./BookHighlights";
import { bookendYearBefore, highlightFlags, ribbonAt, spineThickness } from "../lib/shelf";
import { StackDetails, StackYear } from "./ShelfDetails";
import type { Highlight } from "../lib/highlights";

// Height of the fixed top bar on phones (Chakra size 12).
// Phones have no top bar now (navigation is the bottom tab bar), so the open
// spine sticks to the very top.
const MOBILE_NAV_HEIGHT = 0;

const openInAnimation = {
    "@keyframes bookStackOpenIn": {
        from: { opacity: 0, transform: "translateY(-6px)" },
        to: { opacity: 1, transform: "translateY(0)" },
    },
    animation: "bookStackOpenIn 220ms ease-out",
};

// Books in a real stack aren't all the same length; vary each spine a little,
// stable per title so the stack doesn't reshuffle between visits.
function spineWidthPercent(title: string): number {
    let h = 0;
    for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) >>> 0;
    return 86 + (h % 15);
}

function slugIndex(books: Book[], slugParam: string | string[] | undefined): number {
    const raw = Array.isArray(slugParam) ? slugParam[0] : slugParam;
    if (!raw) return -1;
    const full = raw.startsWith("/books/") ? raw : `/books/${raw}`;
    return books.findIndex((b) => b.slug === full);
}

interface BookStackProps {
    books: Book[];
}

/** Phone layout: a vertical stack of spines; tapping one opens its review in place. */
export function BookStack({ books }: BookStackProps) {
    const router = useRouter();
    const [openIndex, setOpenIndex] = React.useState(() => slugIndex(books, router.query.slug));
    const rowRefs = React.useRef<(HTMLDivElement | null)[]>([]);
    const anchor = React.useRef<{ index: number; top: number; closing: boolean } | null>(null);

    // Keep in step with the URL (back button, links to /books/<isbn>).
    React.useEffect(() => {
        setOpenIndex(slugIndex(books, router.query.slug));
    }, [router.query.slug, books]);

    // Opened from a direct link: bring that book into view once.
    React.useEffect(() => {
        const idx = slugIndex(books, router.query.slug);
        if (idx >= 0) rowRefs.current[idx]?.scrollIntoView({ block: "start" });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // When a book above the tapped one closes, everything below shifts up.
    // Scroll by the same amount so the tapped spine stays under the finger.
    React.useLayoutEffect(() => {
        const a = anchor.current;
        if (!a) return;
        anchor.current = null;
        const el = rowRefs.current[a.index];
        if (!el) return;
        const top = el.getBoundingClientRect().top;
        if (a.closing && top < MOBILE_NAV_HEIGHT) {
            // Closed from far down a long review: land back on that spine.
            el.scrollIntoView({ block: "start" });
            return;
        }
        const delta = top - a.top;
        if (Math.abs(delta) > 1) window.scrollBy(0, delta);
    }, [openIndex]);

    const toggle = (index: number) => {
        const el = rowRefs.current[index];
        const closing = index === openIndex;
        if (el) anchor.current = { index, top: el.getBoundingClientRect().top, closing };
        const next = closing ? -1 : index;
        setOpenIndex(next);
        router.replace(next === -1 ? "/books" : books[next].slug, undefined, {
            shallow: true,
            scroll: false,
        });
    };

    return (
        <Flex direction="column" gap="3px">
            {books.map((book, index) => {
                const isOpen = index === openIndex;
                const year = bookendYearBefore(books, index);
                return (
                    <Box
                        key={book.slug}
                        ref={(el: HTMLDivElement | null) => {
                            rowRefs.current[index] = el;
                        }}
                        scrollMarginTop={`${MOBILE_NAV_HEIGHT + 8}px`}
                    >
                        {year && <StackYear year={year} />}
                        <Box
                            as="button"
                            type="button"
                            onClick={() => toggle(index)}
                            aria-expanded={isOpen}
                            display="flex"
                            alignItems="center"
                            justifyContent="space-between"
                            gap={3}
                            w={isOpen ? "100%" : `${spineWidthPercent(book.title)}%`}
                            mx="auto"
                            // Thicker books are thicker spines: 44px (still a comfortable
                            // tap) up to 68px, by page count.
                            minH={`${Math.round(44 + 24 * spineThickness(book.pageCount))}px`}
                            py={2}
                            px={4}
                            position={isOpen ? "sticky" : "relative"}
                            top={isOpen ? `${MOBILE_NAV_HEIGHT}px` : undefined}
                            zIndex={isOpen ? 10 : undefined}
                            // Visible, so highlight flags and the ribbon can poke out the ends.
                            overflow="visible"
                            borderRadius="2px"
                            textAlign="left"
                            bg={book.spineColor}
                            color={book.textColor}
                            boxShadow="inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -2px 0 rgba(0,0,0,0.18)"
                            transition="width 250ms ease"
                            sx={{ WebkitTapHighlightColor: "transparent" }}
                        >
                            <Box
                                position="absolute"
                                inset={0}
                                pointerEvents="none"
                                opacity={0.2}
                                borderRadius="2px"
                                backgroundImage={PAPER_TEXTURE}
                            />
                            <StackDetails
                                flags={highlightFlags(book)}
                                ribbon={ribbonAt(book)}
                                hidden={isOpen}
                            />
                            <Text
                                position="relative"
                                fontFamily={`"DM Sans", sans-serif`}
                                fontSize="13px"
                                fontWeight="600"
                                lineHeight="1.25"
                                noOfLines={2}
                            >
                                {spineTitle(book.title)}
                            </Text>
                            <Text
                                position="relative"
                                fontFamily={`"DM Sans", sans-serif`}
                                fontSize="11px"
                                lineHeight="1.25"
                                opacity={0.85}
                                noOfLines={2}
                                flexShrink={0}
                                maxW="38%"
                                textAlign="right"
                            >
                                {book.author}
                            </Text>
                        </Box>

                        {isOpen && (
                            <Box
                                bg="bg.surface"
                                borderWidth="1px"
                                borderTopWidth={0}
                                borderColor="border.subtle"
                                px={4}
                                pt={4}
                                pb={3}
                                mb={3}
                                sx={openInAnimation}
                            >
                                <Flex gap={4} mb={4} align="flex-start">
                                    <Image
                                        src={book.coverImage}
                                        alt={book.title}
                                        w="96px"
                                        flexShrink={0}
                                        borderRadius="2px"
                                        boxShadow="md"
                                        onError={(e) => {
                                            (e.target as HTMLImageElement).src = "/books/null.jpg";
                                        }}
                                    />
                                    <Box minW={0}>
                                        <Heading size="md" lineHeight="short">
                                            {book.title}
                                        </Heading>
                                        <Text color="text.muted" mt={1}>
                                            {book.author}
                                        </Text>
                                        {book.date && <StarRating rating={book.rating} size="18px" mt={2} />}
                                        <Text color="text.muted" fontSize="sm" mt={1}>
                                            {readStatus(book)}
                                        </Text>
                                    </Box>
                                </Flex>
                                {book.summary ? (
                                    <MarkdownRenderer>{book.summary}</MarkdownRenderer>
                                ) : (
                                    <Text color="text.muted" fontStyle="italic">
                                        No review yet.
                                    </Text>
                                )}
                                <PhoneHighlights isbn={book.ISBN} />
                                <Flex justify="flex-end" mt={2}>
                                    <Button size="sm" variant="ghost" onClick={() => toggle(index)}>
                                        Close
                                    </Button>
                                </Flex>
                            </Box>
                        )}
                    </Box>
                );
            })}
        </Flex>
    );
}

// The phone shelf opens books without loading their pages, so fetch the
// highlights when a book is opened.
function PhoneHighlights({ isbn }: { isbn: string }) {
    const [highlights, setHighlights] = React.useState<Highlight[]>([]);
    React.useEffect(() => {
        let cancelled = false;
        fetch(`/api/books/highlights/${encodeURIComponent(isbn)}`)
            .then((r) => (r.ok ? r.json() : { highlights: [] }))
            .then((d) => {
                if (!cancelled) setHighlights(d.highlights || []);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [isbn]);
    return <BookHighlights highlights={highlights} />;
}
