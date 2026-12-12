import {
    Flex,
    Heading,
    Stack,
    VStack,
    Text,
    Divider,
    Box,
} from "@chakra-ui/react";
import { GetStaticPropsContext } from "next";
import Layout from "../../components/Layout";
import { Prose } from "@nikolovlazar/chakra-ui-prose";
import { Book, getAllBooks, getBookSlugsOnly, getBook, Content } from "../../lib/books";
import { Bookshelf } from "../../components/Bookshelf";
import { NextSeo } from "next-seo";
import type { NextPageWithLayout } from "../_app";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { StarRating, formatRating } from "../../components/StarRating";
import { BookHighlights } from "../../components/BookHighlights";
import { getBookHighlights, withHighlightCounts, Highlight } from "../../lib/highlights";
import { readStatus } from "../../lib/bookText";
import { withPageCounts } from "../../lib/pageCounts";

interface BooksProps {
    books: Book[];
    book?: Content<Book>;
    highlights?: Highlight[];
}

function seoDescription(b: Book): string {
    const parts = [`By: ${b.author}`, readStatus(b)];
    if (b.date) parts.push(`Rating: ${formatRating(b.rating)}`);
    return parts.join(" - ");
}

const Books: NextPageWithLayout<BooksProps> = ({ books, book, highlights = [] }: BooksProps) => {
    if (book) {
        return (
            <>
                <NextSeo
                    title={book.metadata.title}
                    description={seoDescription(book.metadata)}
                    openGraph={{
                        title: book.metadata.title,
                        description: seoDescription(book.metadata),
                    }}
                />
                <Stack spacing={3}>
                    <Flex direction="row" align="flex-start" gap={200}>
                        <VStack align="flex-start" flexGrow={1}>
                            <Heading size="xl">{book.metadata.title}</Heading>
                            <Text color="text.muted" fontSize="xl">
                                By: {book.metadata.author} - {readStatus(book.metadata)}
                            </Text>
                            {book.metadata.date && <StarRating rating={book.metadata.rating} size="20px" />}
                        </VStack>
                    </Flex>
                    <Prose>
                        <MarkdownRenderer>{book.source}</MarkdownRenderer>
                    </Prose>
                    <BookHighlights highlights={highlights} />
                </Stack>
            </>
        );
    }
    return (
        <>
            <NextSeo title="Bookshelf" />

        </>
    );
};

export default Books;

Books.getLayout = (page: JSX.Element) => (
    <Layout>
        <Flex direction="column" gap={8}>
            <Bookshelf books={page.props.books} />
            {page.props.book ? (
                // On phones the review opens inside the stack instead.
                <Box display={{ base: "none", md: "block" }}>
                    <Divider mb={8} />
                    {page}
                </Box>
            ) : (
                page
            )}
        </Flex>
    </Layout>
);

export async function getStaticPaths() {
    const paths = await getBookSlugsOnly();
    return {
        paths: [
            { params: { slug: undefined } },
            ...paths.map((slug: string) => ({
                params: { slug: [slug.replace('/books/', '')] }
            }))
        ],
        fallback: "blocking",
    };
}

export async function getStaticProps({ params }: GetStaticPropsContext) {
    if (params && params.slug && params.slug.length > 1) {
        return {
            redirect: {
                destination: "/books",
            },
        };
    }
    const books = await withPageCounts(await withHighlightCounts(await getAllBooks()));

    if (!params || !params.slug || params.slug.length === 0) {
    return {
        props: {
            books,
        },
        revalidate: 3600 // Revalidate every hour instead of every minute
    };
    }

    const slug = params.slug[0] as string;
    const book = await getBook(slug, books);

    if (!book) {
        return {
            notFound: true,
        };
    }

    const highlights = await getBookHighlights(book.metadata);

    return {
        props: { books, book, highlights },
        revalidate: 3600 // Revalidate every hour instead of every minute
    };
}
