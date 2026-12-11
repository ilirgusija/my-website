import { Box, BoxProps } from "@chakra-ui/react";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";

interface PaperAbstractProps extends BoxProps {
  text: string;
}

/** Renders an arXiv abstract, typesetting any $...$ math with KaTeX. */
export function PaperAbstract({ text, ...rest }: PaperAbstractProps) {
  return (
    <Box
      color="text.primary"
      lineHeight="tall"
      sx={{ p: { margin: 0 }, "p + p": { mt: 3 } }}
      {...rest}
    >
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
        // Abstracts are plain prose; don't turn stray markdown syntax into headings or lists.
        disallowedElements={["h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "pre", "code", "blockquote", "img", "hr", "table"]}
        unwrapDisallowed
      >
        {text}
      </ReactMarkdown>
    </Box>
  );
}
