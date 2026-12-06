import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../../src/design-system/Icon';
import { useColors } from '../../../src/design-system/theme';
import { fonts } from '../../../src/design-system/tokens';

const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Início', icon: 'home' },
  { name: 'extrato', label: 'Extrato', icon: 'list' },
  { name: 'analise', label: 'Análise', icon: 'pie' },
  { name: 'cartoes', label: 'Cartões', icon: 'card' },
  { name: 'patrimonio', label: 'Patrimônio', icon: 'trend' },
];

type TabBarProps = Parameters<
  NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

// Floating white pill; the active tab is a black pill with its label.
function FloatingTabBar({ state, navigation }: TabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: insets.bottom + 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 6,
        borderRadius: 34,
        backgroundColor: colors.navBackground,
        borderWidth: 1,
        borderColor: colors.navBorder,
        shadowColor: '#16171B',
        shadowOpacity: 0.12,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 10 },
        elevation: 10,
      }}
    >
      {state.routes.map((route, index) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const focused = state.index === index;
        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented)
            navigation.navigate(route.name);
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: focused }}
            onPress={onPress}
            style={{
              height: 52,
              minWidth: 52,
              paddingHorizontal: focused ? 18 : 0,
              borderRadius: 26,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: focused ? colors.action : 'transparent',
            }}
          >
            <Icon
              name={tab.icon}
              size={22}
              color={focused ? colors.onAction : colors.navIdle}
              strokeWidth={focused ? 2.3 : 2}
            />
            {focused ? (
              <Text
                style={{
                  color: colors.onAction,
                  fontFamily: fonts.bold,
                  fontSize: 14,
                }}
              >
                {tab.label}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.canvas },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: tab.label }}
        />
      ))}
    </Tabs>
  );
}
