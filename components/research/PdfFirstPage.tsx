import { Box, BoxProps, Icon, Link, Skeleton, Text, Flex } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { FiExternalLink } from "react-icons/fi";

// Renders page 1 of a PDF in the browser with PDF.js. The PDF must be
// same-origin: either a self-hosted file under public/papers, or an arXiv PDF
// read through /arxiv/pdf/... (a rewrite to arxiv.org in next.config.js), so no
// CORS or serverless proxy is needed. If anything fails the preview hides
// itself; the card still has the title, abstract and links.

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";
const RENDER_WIDTH = 900;

// One render per PDF per page load, shared between the list and the paper page.
const rendered = new Map<string, Promise<string>>();

function loadPdfJs(): Promise<any> {
  const w = window as any;
  if (w.pdfjsLib) return Promise.resolve(w.pdfjsLib);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PDFJS}/pdf.min.js"]`
    );
    const script = existing ?? document.createElement("script");
    const done = () => {
      const lib = w.pdfjsLib;
      if (!lib) return reject(new Error("PDF.js missing"));
      lib.GlobalWorkerOptions.workerSrc = `${PDFJS}/pdf.worker.min.js`;
      resolve(lib);
    };
    script.addEventListener("load", done);
    script.addEventListener("error", () => reject(new Error("PDF.js failed to load")));
    if (!existing) {
      script.src = `${PDFJS}/pdf.min.js`;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

async function renderFirstPage(url: string): Promise<string> {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ url, disableAutoFetch: true }).promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: RENDER_WIDTH / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    pdf.destroy();
  }
}

interface PdfFirstPageProps extends BoxProps {
  /** Same-origin PDF path to render. */
  src: string;
  title: string;
  /** Where a click goes. */
  href: string;
  /** Shown on hover, e.g. "arXiv:2604.21693" or "PDF". */
  label: string;
  /** Show the whole page instead of the top part (title, authors, abstract). */
  full?: boolean;
}

export function PdfFirstPage({
  src: pdf,
  title,
  href,
  label,
  full = false,
  ...rest
}: PdfFirstPageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const url = pdf;
    const start = () => {
      if (!rendered.has(url)) rendered.set(url, renderFirstPage(url));
      rendered
        .get(url)!
        .then((s) => !cancelled && setSrc(s))
        .catch((err) => {
          rendered.delete(url);
          console.warn("PDF preview failed:", err);
          if (!cancelled) setFailed(true);
        });
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: "300px" }
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [pdf]);

  if (failed) return null;

  return (
    <Box ref={ref} {...rest}>
      <Link
        href={href}
        isExternal
        display="block"
        position="relative"
        borderWidth="1px"
        borderColor="border.subtle"
        borderRadius="md"
        overflow="hidden"
        bg="white"
        sx={{ aspectRatio: full ? "8.5 / 11" : "16 / 9" }}
        transition="all 0.2s"
        _hover={{ borderColor: "accent.link", shadow: "md" }}
        role="group"
        aria-label={`First page of ${title}`}
      >
        {src ? (
          <Box
            as="img"
            src={src}
            alt={`First page of ${title}`}
            w="100%"
            h="100%"
            objectFit="cover"
            // Cards skip the page's top margin so the title block fills the crop.
            objectPosition={full ? "top" : "center 17%"}
          />
        ) : (
          <Skeleton w="100%" h="100%" startColor="bg.surface" endColor="border.subtle" />
        )}
        {!full && (
          <Box
            position="absolute"
            insetX={0}
            bottom={0}
            h="30%"
            bgGradient="linear(to-b, transparent, white)"
            pointerEvents="none"
          />
        )}
        <Flex
          position="absolute"
          right={2}
          bottom={2}
          align="center"
          gap={1}
          px={2}
          py={1}
          borderRadius="md"
          bg="blackAlpha.700"
          color="white"
          fontSize="xs"
          opacity={0}
          _groupHover={{ opacity: 1 }}
          transition="opacity 0.2s"
        >
          <Icon as={FiExternalLink} boxSize={3} />
          <Text>{label}</Text>
        </Flex>
      </Link>
    </Box>
  );
}
