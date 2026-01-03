import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../HomeStack/HomeScreen';
import MasukUangPage from './MasukUangPage';
import AddKasMasuk from './AddKasMasuk';
import DetailKasMasuk from './DetailKasMasuk';
import KasKeluarPage from './KasKeluarPage';
import AddKasKeluar from './AddKasKeluar';
import DetailKasKeluar from './DetailKasKeluar';

const Stack = createNativeStackNavigator();

export default function StackHome() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomePage" component={HomeScreen} />
      <Stack.Screen name="MasukUangPage" component={MasukUangPage} />
      <Stack.Screen name="AddKasMasuk" component={AddKasMasuk} />
      <Stack.Screen name="DetailKasMasuk" component={DetailKasMasuk} />
      <Stack.Screen name="KasKeluarPage" component={KasKeluarPage} />
      <Stack.Screen name="AddKasKeluar" component={AddKasKeluar} />
      <Stack.Screen name="DetailKasKeluar" component={DetailKasKeluar} />
    </Stack.Navigator>
  );
}
