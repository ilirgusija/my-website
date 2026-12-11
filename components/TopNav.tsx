import { Flex, HStack, Icon, Text, Box } from "@chakra-ui/react";
import Link from "next/link";
import { useRouter } from "next/router";
import { FiGithub, FiLinkedin, FiMail } from "react-icons/fi";
import { ThemeToggleButton } from "./ThemeToggleButton";
import { useEmailHref } from "../lib/useEmailHref";

export const TOP_NAV_HEIGHT = 12; // Chakra units (48px)

const PAGES = [
  { href: "/", label: "Home" },
  { href: "/research", label: "Research" },
  { href: "/books", label: "Bookshelf" },
  { href: "/notes", label: "Notes" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

/** Fixed bar across the top on tablets and desktops; phones use PhoneTabBar. */
export function TopNav() {
  const router = useRouter();
  const pathname = router.asPath.split(/[?#]/)[0];
  const emailHref = useEmailHref();

  const iconLink = (href: string, label: string, icon: typeof FiGithub) => (
    <Link href={href} target="_blank" aria-label={label}>
      <Box color="text.muted" _hover={{ color: "text.primary" }} p={1}>
        <Icon as={icon} boxSize={4} display="block" />
      </Box>
    </Link>
  );

  return (
    <Flex
      as="nav"
      aria-label="Main"
      position="fixed"
      top={0}
      left={0}
      width="100%"
      height={TOP_NAV_HEIGHT}
      display={{ base: "none", md: "flex" }}
      justify="center"
      zIndex={100}
      borderBottom="1px solid"
      borderBottomColor="border.subtle"
      bg="bg.canvas"
    >
      <Flex width="100%" maxW="1440px" px={6} align="center" justify="space-between">
        <HStack spacing={8}>
          {PAGES.map((page) => (
            <Link key={page.href} href={page.href}>
              <Text
                fontSize="lg"
                color={isActive(pathname, page.href) ? "text.primary" : "text.muted"}
                _hover={{ color: "text.primary" }}
              >
                {page.label}
              </Text>
            </Link>
          ))}
        </HStack>
        <HStack spacing={3}>
          {iconLink("https://github.com/ilirgusija", "GitHub", FiGithub)}
          {iconLink("https://linkedin.com/in/ilir-gusija", "LinkedIn", FiLinkedin)}
          {iconLink(emailHref, "Email", FiMail)}
          <ThemeToggleButton size="sm" />
        </HStack>
      </Flex>
    </Flex>
  );
}
