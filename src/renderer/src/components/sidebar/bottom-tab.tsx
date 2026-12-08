/* eslint-disable */
import { Tabs } from '@chakra-ui/react'
import { FiCamera, FiMonitor, FiGlobe, FiHome } from 'react-icons/fi'
import { useTranslation } from 'react-i18next'
import { sidebarStyles } from './sidebar-styles'
import CameraPanel from './camera-panel'
import ScreenPanel from './screen-panel'
import BrowserPanel from './browser-panel'
import { CompanionHome } from '@/modules/companion/CompanionHome'

function BottomTab({ onOpenSettings }: { onOpenSettings: () => void }): JSX.Element {
  const { t } = useTranslation();

  return (
    <Tabs.Root
      defaultValue="home"
      variant="plain"
      {...sidebarStyles.bottomTab.container}
    >
      <Tabs.List {...sidebarStyles.bottomTab.list}>
        <Tabs.Trigger value="home" {...sidebarStyles.bottomTab.trigger}>
          <FiHome />
          {t('sidebar.home')}
        </Tabs.Trigger>
        <Tabs.Trigger value="camera" {...sidebarStyles.bottomTab.trigger}>
          <FiCamera />
          {t('sidebar.camera')}
        </Tabs.Trigger>
        <Tabs.Trigger value="screen" {...sidebarStyles.bottomTab.trigger}>
          <FiMonitor />
          {t('sidebar.screen')}
        </Tabs.Trigger>
        <Tabs.Trigger value="browser" {...sidebarStyles.bottomTab.trigger}>
          <FiGlobe />
          {t('sidebar.browser')}
        </Tabs.Trigger>
      </Tabs.List>

      <Tabs.Content value="home">
        <CompanionHome onOpenSettings={onOpenSettings} />
      </Tabs.Content>

      <Tabs.Content value="camera">
        <CameraPanel />
      </Tabs.Content>

      <Tabs.Content value="screen">
        <ScreenPanel />
      </Tabs.Content>

      <Tabs.Content value="browser">
        <BrowserPanel />
      </Tabs.Content>
    </Tabs.Root>
  );
}

export default BottomTab
