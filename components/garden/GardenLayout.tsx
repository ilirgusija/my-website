import { Box } from '@chakra-ui/react';
import { PropsWithChildren } from 'react';
import { PhoneTabBar, TAB_BAR_CLEARANCE } from "../PhoneTabBar";
import { TopNav } from "../TopNav";

/**
 * Notes-section layout for stacked notes.
 * Same nav as Layout but uses full viewport width for the stacking area.
 */
export function GardenLayout({ children }: PropsWithChildren) {
    return (
        <Box position="relative" minH="100vh">
            <TopNav />

            {/* Content area — constrained width for readability */}
            <Box
                pt={{ base: 6, md: 16 }}
                pb={{ base: TAB_BAR_CLEARANCE, md: 0 }}
                pl={{ base: 0, lg: 6 }}
                minH="100vh"
                maxW={{ lg: '1000px' }}
            >
                {children}
            </Box>
            <PhoneTabBar />
        </Box>
    );
}
