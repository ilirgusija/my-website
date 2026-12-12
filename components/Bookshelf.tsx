import {
  Box,
  Icon,
  HStack,
  Flex,
  Heading,
  Image,
  Center,
} from "@chakra-ui/react";
import React from "react";
import { Book } from "../lib/books";
import { FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { useRouter } from "next/router";
import { BookStack } from "./BookStack";
import { PAPER_TEXTURE } from "./paperTexture";
import { authorSurname, spineTitle } from "../lib/bookText";
import { bookendYearBefore, highlightFlags, ribbonAt, spineThickness } from "../lib/shelf";
import { Bookends, SpineDetails } from "./ShelfDetails";

interface BookshelfProps {
  books: Book[];
}

// Below Chakra's md breakpoint (48em). Undefined until the page has loaded,
// because the static HTML can't know the screen width.
function useIsPhone(): boolean | undefined {
  const [isPhone, setIsPhone] = React.useState<boolean>();
  React.useEffect(() => {
    const query = window.matchMedia("(max-width: 47.99em)");
    const update = () => setIsPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isPhone;
}

/** Phones get a vertical stack; wider screens keep the 3D shelf. */
export function Bookshelf({ books }: BookshelfProps) {
  const isPhone = useIsPhone();
  if (isPhone === undefined) return <Box minH={{ base: "220px", md: "300px", lg: "340px" }} />;
  return isPhone ? <BookStack books={books} /> : <DesktopShelf books={books} />;
}

// Large screens (Chakra lg, 62em and up) get bigger books than tablets.
function useIsLarge(): boolean {
  const [isLarge, setIsLarge] = React.useState(
    () => window.matchMedia("(min-width: 62em)").matches
  );
  React.useEffect(() => {
    const query = window.matchMedia("(min-width: 62em)");
    const update = () => setIsLarge(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isLarge;
}

// Room left and right of the books inside the scroller, so the first and last
// spines aren't hidden under the arrow overlays.
const EDGE_PAD = 56;
// Space under the books for reading ribbons to hang over the shelf's front edge.
const RIBBON_ROOM = 16;

function DesktopShelf({ books }: BookshelfProps) {
  const router = useRouter();
  const isLarge = useIsLarge();
  const [bookIndex, setBookIndex] = React.useState(-1);
  // Whether there is more shelf to either side, which decides the arrows.
  const [atStart, setAtStart] = React.useState(true);
  const [atEnd, setAtEnd] = React.useState(false);

  // The shelf is a native horizontal scroller, so touch swipes, trackpads and
  // shift+wheel all work. The arrows drive the same scroller.
  const viewportRef = React.useRef<HTMLDivElement>(null);

  const scale = isLarge ? 1.4 : 1.2;
  const interBookGap = isLarge ? 6 : 5;
  const height = Math.round(220 * scale);
  // Covers are all the same width; only the spines follow page counts.
  const coverPx = Math.round(41.5 * scale) * 4;

  const coverWidth = `${coverPx}px`;
  const bookHeight = `${height}px`;

  // Spine width from page count: 32 to 66px before scaling (45 to 92px on large
  // screens). The thinnest still fits two lines of title.
  const spineWidths = React.useMemo(
    () => books.map((b) => Math.round((32 + 34 * spineThickness(b.pageCount)) * scale)),
    [books, scale]
  );
  const bookRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  const updateEdges = React.useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 1);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
  }, []);

  // Read the scroll position at most once per frame.
  const edgeFrame = React.useRef<number | null>(null);
  const onScroll = React.useCallback(() => {
    if (edgeFrame.current !== null) return;
    edgeFrame.current = requestAnimationFrame(() => {
      edgeFrame.current = null;
      updateEdges();
    });
  }, [updateEdges]);

  React.useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges, books.length]);

  React.useEffect(() => {
    const slugParam = router.query.slug;
    const raw = Array.isArray(slugParam) ? slugParam[0] : slugParam;
    if (!raw) {
      setBookIndex(-1);
      return;
    }
    const fullSlug = raw.startsWith("/books/") ? raw : `/books/${raw}`;
    const idx = books.findIndex((b) => b.slug === fullSlug);
    if (idx !== -1) setBookIndex(idx);
  }, [router.query.slug, books]);

  // Bring an opened book fully into view with as little movement as possible.
  // Run again once the 500ms open animation has widened it.
  React.useEffect(() => {
    const reveal = () => {
      const el = viewportRef.current;
      if (!el || bookIndex < 0) {
        updateEdges();
        return;
      }
      const bookEl = bookRefs.current[bookIndex];
      if (!bookEl) return;
      // offsetLeft is the book's place in the scrolled content, whatever the scroll.
      const bookLeft = bookEl.offsetLeft;
      const bookRight = bookLeft + spineWidths[bookIndex] + coverPx;
      const pad = EDGE_PAD + 24;
      let target = el.scrollLeft;
      if (target < bookRight + pad - el.clientWidth) target = bookRight + pad - el.clientWidth;
      if (target > bookLeft - pad) target = bookLeft - pad;
      target = Math.max(0, target);
      if (Math.abs(target - el.scrollLeft) > 1) {
        el.scrollTo({ left: target, behavior: "smooth" });
      }
      updateEdges();
    };
    reveal();
    const t = setTimeout(reveal, 520);
    return () => clearTimeout(t);
  }, [bookIndex, updateEdges, spineWidths, coverPx]);

  // Hovering an arrow with a mouse glides the shelf at a steady speed until
  // the pointer leaves or the shelf runs out. Time-based, one frame at a time,
  // and it never touches React state, so there is nothing to feed back on.
  const glideFrame = React.useRef<number | null>(null);
  const stopGlide = React.useCallback(() => {
    if (glideFrame.current !== null) cancelAnimationFrame(glideFrame.current);
    glideFrame.current = null;
  }, []);
  const startGlide = React.useCallback(
    (direction: 1 | -1) => {
      stopGlide();
      const el = viewportRef.current;
      if (!el) return;
      const speed = 420; // px per second
      let last = performance.now();
      const step = (now: number) => {
        const dt = Math.min(now - last, 50) / 1000;
        last = now;
        const before = el.scrollLeft;
        el.scrollLeft = before + direction * speed * dt;
        const stuck = Math.abs(el.scrollLeft - before) < 0.1 && speed * dt >= 1;
        if (stuck) {
          glideFrame.current = null;
          return;
        }
        glideFrame.current = requestAnimationFrame(step);
      };
      glideFrame.current = requestAnimationFrame(step);
    },
    [stopGlide]
  );
  React.useEffect(() => stopGlide, [stopGlide]);

  // A tap or click on an arrow moves most of a screen's width.
  const page = React.useCallback((direction: 1 | -1) => {
    const el = viewportRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);

  const arrowProps = (direction: 1 | -1) => ({
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse") startGlide(direction);
    },
    onPointerLeave: stopGlide,
    onClick: () => {
      stopGlide();
      page(direction);
    },
  });

  const arrowFade = (side: "left" | "right") =>
    `linear-gradient(to ${side === "left" ? "right" : "left"}, var(--chakra-colors-bg-canvas) 35%, transparent)`;

  const arrow = (direction: 1 | -1) => {
    const hidden = direction === -1 ? atStart : atEnd;
    return (
      <Flex
        position="absolute"
        top={0}
        bottom="18px"
        {...(direction === -1 ? { left: 0 } : { right: 0 })}
        width={`${EDGE_PAD + 16}px`}
        align="center"
        justify={direction === -1 ? "flex-start" : "flex-end"}
        px="8px"
        bg={arrowFade(direction === -1 ? "left" : "right")}
        opacity={hidden ? 0 : 1}
        pointerEvents={hidden ? "none" : "auto"}
        transition="opacity 150ms"
        zIndex={2}
        cursor="pointer"
        role="button"
        aria-label={direction === -1 ? "Scroll shelf left" : "Scroll shelf right"}
        {...arrowProps(direction)}
      >
        <Center
          boxSize="40px"
          borderRadius="full"
          bg="bg.surface"
          borderWidth="1px"
          borderColor="border.subtle"
          boxShadow="0 4px 14px rgba(40, 28, 16, 0.18)"
          color="text.primary"
          transition="transform 150ms"
          _hover={{ transform: "scale(1.08)" }}
        >
          <Icon as={direction === -1 ? FaChevronLeft : FaChevronRight} boxSize={3.5} />
        </Center>
      </Flex>
    );
  };

  return (
    <>
      {/* Wider than the text column: it spans the window (up to 1440px),
          centred on the page, lined up with the top navigation bar. */}
      <Box
        position="relative"
        ml={{ md: "calc(50% - min(50vw - 24px, 720px))" }}
        width={{ md: "min(calc(100vw - 48px), 1440px)" }}
      >
        {arrow(-1)}
        <HStack
          alignItems="center"
          gap={`${interBookGap}px`}
          overflowX="auto"
          overflowY="hidden"
          ref={viewportRef}
          onScroll={onScroll}
          px={`${EDGE_PAD}px`}
          // Room above for highlight flags and the hover lift; below, ribbons hang
          // over the front of the shelf, which is pulled up behind them.
          pt="20px"
          pb={`${RIBBON_ROOM}px`}
          position="relative"
          zIndex={1}
          sx={{
            scrollbarWidth: "none",
            "&::-webkit-scrollbar": { display: "none" },
            overscrollBehaviorX: "contain",
            WebkitOverflowScrolling: "touch",
            // Pull a closed book out a little on hover, as if about to take it.
            "@media (hover: hover)": {
              "& > button[data-book]:not([data-open]):hover": {
                transform: "translateY(-7px)",
              },
            },
          }}
        >
          {books.map((book, index) => {
            const isOpen = bookIndex === index;
            const spineWidth = `${spineWidths[index]}px`;
            const bookWidth = `${spineWidths[index] + coverPx}px`;
            const bookendYear = bookendYearBefore(books, index);
            return (
              <React.Fragment key={book.slug}>
              {bookendYear && (
                <Bookends year={bookendYear} height={Math.round(height * 0.42)} />
              )}
              <button
                ref={(el) => {
                  bookRefs.current[index] = el;
                }}
                data-book=""
                data-open={isOpen ? "" : undefined}
                onClick={() => {
                  if (index === bookIndex) {
                    // Close the book - update router to clear the slug
                    // The useEffect will handle updating bookIndex to -1
                    router.replace('/books');
                  } else {
                    setBookIndex(index);
                    router.push(book.slug);
                  }
                }}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "flex-start",
                  outline: "none",
                  flexShrink: 0,
                  width: isOpen ? bookWidth : spineWidth,
                  position: "relative",
                  perspective: "1000px",
                  WebkitPerspective: "1000px",
                  gap: "0px",
                  transition: "width 500ms ease, transform 180ms ease",
                  willChange: "auto",
                }}
              >
                <Flex
                  alignItems="flex-start"
                  justifyContent="center"
                  width={spineWidth}
                  height={bookHeight}
                  flexShrink={0}
                  position="relative"
                  transformOrigin="right"
                  backgroundColor={book.spineColor}
                  color={book.textColor}
                  transform={`translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateX(0deg) rotateY(${bookIndex === index ? "-60deg" : "0deg"
                    }) rotateZ(0deg) skew(0deg, 0deg)`}
                  transition={"all 500ms ease"}
                  willChange="auto"
                  filter="brightness(0.8) contrast(2)"
                  style={{
                    transformStyle: "preserve-3d",
                  }}
                >
                  <span
                    style={{
                      pointerEvents: "none",
                      position: "absolute",
                      top: 0,
                      left: 0,
                      zIndex: 50,
                      height: bookHeight,
                      width: spineWidth,
                      opacity: 0.4,
                      backgroundImage: PAPER_TEXTURE,
                    }}
                  />
                  <Flex
                    direction="column"
                    align="center"
                    justify="space-between"
                    height="100%"
                    py={`${Math.round(10 * scale)}px`}
                    overflow="hidden"
                    userSelect="none"
                    fontFamily={`"DM Sans", sans-serif`}
                  >
                    <Heading
                      as="h2"
                      fontFamily="inherit"
                      fontSize={isLarge ? "14px" : "12.5px"}
                      lineHeight="1.2"
                      letterSpacing="0"
                      style={{ writingMode: "vertical-rl" }}
                      maxHeight={`${height - Math.round(70 * scale)}px`}
                      maxWidth={`${spineWidths[index] - 6}px`}
                      overflow="hidden"
                    >
                      {spineTitle(book.title)}
                    </Heading>
                    <Box
                      as="span"
                      fontSize={isLarge ? "12px" : "11px"}
                      opacity={0.85}
                      style={{ writingMode: "vertical-rl" }}
                      whiteSpace="nowrap"
                      overflow="hidden"
                      textOverflow="ellipsis"
                      maxHeight={`${Math.round(56 * scale)}px`}
                    >
                      {authorSurname(book.author)}
                    </Box>
                  </Flex>
                </Flex>
                <Box
                  position="relative"
                  flexShrink={0}
                  overflow="hidden"
                  transformOrigin="left"
                  transform={`translate3d(0px, 0px, 0px) scale3d(1, 1, 1) rotateX(0deg) rotateY(${bookIndex === index ? "30deg" : "88.8deg"
                    }) rotateZ(0deg) skew(0deg, 0deg)`}
                  transition={"all 500ms ease"}
                  willChange="auto"
                  style={{
                    transformStyle: "preserve-3d",
                  }}
                >
                  <span
                    style={{
                      pointerEvents: "none",
                      position: "absolute",
                      top: 0,
                      right: 0,
                      zIndex: 50,
                      height: bookHeight,
                      width: coverWidth,
                      opacity: 0.4,
                      backgroundImage: PAPER_TEXTURE,
                    }}
                  />
                  <span
                    style={{
                      pointerEvents: "none",
                      position: "absolute",
                      top: 0,
                      left: 0,
                      zIndex: 50,
                      height: bookHeight,
                      width: coverWidth,
                      background: `linear-gradient(to right, rgba(255, 255, 255, 0) 2px, rgba(255, 255, 255, 0.5) 3px, rgba(255, 255, 255, 0.25) 4px, rgba(255, 255, 255, 0.25) 6px, transparent 7px, transparent 9px, rgba(255, 255, 255, 0.25) 9px, transparent 12px)`,
                    }}
                  />
                  <Image
                    src={book.coverImage}
                    alt={book.title}
                    width={coverWidth}
                    height={bookHeight}
                    style={{
                      transition: "all 500ms ease",
                      willChange: "auto",
                    }}
                    onError={(e) => {
                      // Fallback to a placeholder if image fails to load
                      const target = e.target as HTMLImageElement;
                      target.src = '/books/null.jpg';
                    }}
                    decoding="async"
                  />
                </Box>
                <SpineDetails
                  flags={highlightFlags(book)}
                  ribbon={ribbonAt(book)}
                  hidden={isOpen}
                />
              </button>
              </React.Fragment>
            );
          })}
        </HStack>
        {/* The shelf the books stand on. */}
        <Box
          height="18px"
          mt={`-${RIBBON_ROOM}px`}
          position="relative"
          mx="12px"
          borderRadius="3px"
          bg="linear-gradient(to bottom, #a8774c 0%, #8a5d38 35%, #6e4829 100%)"
          boxShadow="inset 0 1px 0 rgba(255, 230, 200, 0.35), 0 12px 24px -8px rgba(30, 18, 8, 0.45)"
        />
        {arrow(1)}
      </Box>
    </>
  );
}