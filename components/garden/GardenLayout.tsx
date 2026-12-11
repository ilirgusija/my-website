import {
    Box,
    Flex,
    VStack,
    HStack,
    Text,
    Icon,
    useColorModeValue,
} from '@chakra-ui/react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { PropsWithChildren } from 'react';
import { FiGithub, FiLinkedin, FiMail } from 'react-icons/fi';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { useEmailHref } from "../../lib/useEmailHref";
import { PhoneTabBar, TAB_BAR_CLEARANCE } from "../PhoneTabBar";

function NavLink({
    link,
    children,
    isExternal,
}: {
    link: string;
    children: string;
    isExternal?: boolean;
}) {
    const router = useRouter();
    const pathname = router.asPath.split('?')[0];
    const activeColor = useColorModeValue('text.primary', 'text.primary');
    const inactiveColor = useColorModeValue('text.muted', 'text.muted');
    const isActive =
        link === '/' ? pathname === '/' : pathname === link || pathname.startsWith(link + '/');

    return (
        <Link href={link} target={isExternal ? '_blank' : '_self'}>
            <Text
                fontSize="lg"
                color={isActive ? activeColor : inactiveColor}
                _hover={{ color: 'text.primary' }}
            >
                {children}
            </Text>
        </Link>
    );
}

/**
 * Garden-specific layout for stacked notes.
 * Same nav as Layout but uses full viewport width for the stacking area.
 */
export function GardenLayout({ children }: PropsWithChildren) {
  const emailHref = useEmailHref();
    return (
        <Box position="relative" minH="100vh">
            {/* Desktop sidebar nav */}
            <Flex
                position="fixed"
                left={6}
                top={6}
                display={{ base: 'none', lg: 'flex' }}
                zIndex={50}
            >
                <VStack align="flex-start" spacing={10}>
                    <VStack align="flex-start">
                        <Text fontWeight="bold" fontSize="smaller">
                            NAVIGATION
                        </Text>
                        <NavLink link="/">Home</NavLink>
                        <NavLink link="/research">Research</NavLink>
                        <NavLink link="/books">Bookshelf</NavLink>
                        <NavLink link="/garden">Garden</NavLink>
                    </VStack>
                    <VStack align="flex-start">
                        <Text fontWeight="bold" fontSize="smaller">
                            FIND ME ON
                        </Text>
                        <Link href="https://github.com/ilirgusija" target="_blank">
                            <HStack color="text.muted" _hover={{ color: "text.primary" }}>
                                <Icon as={FiGithub} boxSize={4} />
                                <Text>GitHub</Text>
                            </HStack>
                        </Link>
                        <Link href="https://linkedin.com/in/ilir-gusija" target="_blank">
                            <HStack color="text.muted" _hover={{ color: "text.primary" }}>
                                <Icon as={FiLinkedin} boxSize={4} />
                                <Text>LinkedIn</Text>
                            </HStack>
                        </Link>
                        <Link href={emailHref} target="_blank">
                            <HStack color="text.muted" _hover={{ color: "text.primary" }}>
                                <Icon as={FiMail} boxSize={4} />
                                <Text>Email</Text>
                            </HStack>
                        </Link>
                    </VStack>
                    <ThemeToggleButton />
                </VStack>
            </Flex>

            {/* Tablet nav bar */}
            <Flex
                justify="center"
                position="fixed"
                top={0}
                display={{ base: 'none', md: 'flex', lg: 'none' }}
                height={12}
                zIndex={50}
                left={0}
                width="100%"
                align="center"
                borderBottom="1px solid"
                borderBottomColor="border.subtle"
                bg="bg.canvas"
                px={4}
            >
                <HStack spacing={8}>
                    <NavLink link="/">Home</NavLink>
                    <NavLink link="/research">Research</NavLink>
                    <NavLink link="/books">Bookshelf</NavLink>
                    <NavLink link="/garden">Garden</NavLink>
                    <ThemeToggleButton size="sm" />
                </HStack>
            </Flex>

            {/* Content area — constrained width for readability */}
            <Box
                pt={{ base: 6, md: 16, lg: 6 }}
                pb={{ base: TAB_BAR_CLEARANCE, md: 0 }}
                pl={{ base: 0, lg: '180px' }}
                minH="100vh"
                maxW={{ lg: '1000px' }}
            >
                {children}
            </Box>
            <PhoneTabBar />
        </Box>
    );
}
