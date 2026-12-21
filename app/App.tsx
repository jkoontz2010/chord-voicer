import React, { useEffect, useState } from 'react';
import { Platform, View, useColorScheme } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useKeepAwake } from 'expo-keep-awake';
import { SafeAreaProvider } from './src/ui/safe';
import { loadStorage } from './src/core/storage';
import { useStore } from './src/core/store';
import { V, boot } from './src/core/controller';
import { dark, light } from './src/core/theme';
import { ThemeProvider } from './src/ui/kit';
import { Main, PlayView } from './src/ui/Main';
import { Teach } from './src/ui/Teach';
import { Drill, Flash } from './src/ui/Drill';
import { Sheet } from './src/ui/Sheet';
import { Explore } from './src/ui/Explore';

/* On the iPad the fonts are built into the app (see the expo-font entry in app.json) and are known by these names.
   In a desktop browser, used only to look at the screens during development, they are loaded here under the same names. */
const webFonts = Platform.OS === 'web' ? {
  'BricolageGrotesque-Bold': require('@expo-google-fonts/bricolage-grotesque/700Bold/BricolageGrotesque_700Bold.ttf'),
  'BricolageGrotesque-Medium': require('@expo-google-fonts/bricolage-grotesque/500Medium/BricolageGrotesque_500Medium.ttf'),
  'IBMPlexSans-Regular': require('@expo-google-fonts/ibm-plex-sans/400Regular/IBMPlexSans_400Regular.ttf'),
  'IBMPlexSans-Medium': require('@expo-google-fonts/ibm-plex-sans/500Medium/IBMPlexSans_500Medium.ttf'),
  'IBMPlexSans-SemiBold': require('@expo-google-fonts/ibm-plex-sans/600SemiBold/IBMPlexSans_600SemiBold.ttf'),
  'IBMPlexSans-Bold': require('@expo-google-fonts/ibm-plex-sans/700Bold/IBMPlexSans_700Bold.ttf'),
  'IBMPlexMono-Regular': require('@expo-google-fonts/ibm-plex-mono/400Regular/IBMPlexMono_400Regular.ttf'),
  'IBMPlexMono-Medium': require('@expo-google-fonts/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf'),
} : {};

function Views() {
  useStore();
  /* one view at a time, as on the website */
  return V.view === 'play' ? <PlayView /> : V.view === 'teach' ? <Teach /> : V.view === 'drill' ? <Drill /> : V.view === 'flash' ? <Flash /> : V.view === 'sheet' ? <Sheet /> : V.view === 'explore' ? <Explore /> : <Main />;
}

export default function App() {
  const [ready, setReady] = useState(false), scheme = useColorScheme();
  useFonts(webFonts);
  useKeepAwake();     /* the screen stays on while you are at the piano */
  useEffect(() => { loadStorage().then(() => { boot(); setReady(true); }); }, []);
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <View style={{ flex: 1, backgroundColor: (scheme === 'dark' ? dark : light).bg }}>
          {ready ? <Views /> : null}
        </View>
        <StatusBar style="auto" />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
