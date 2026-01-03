import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ipAddress } from '../../IpPublic';
import { useFocusEffect,NavigationProp } from '@react-navigation/native';

export default function HomeScreen({ navigation }: { navigation: any }) {
  const [_user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [jumlahSaldo, setJumlahSaldo] = useState(0);
  const [loadingSaldo, setLoadingSaldo] = useState(true);

  const fetchUserProfile = useCallback(async () => {
    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      const rootNav = (navigation as any).getParent ? (navigation as any).getParent() : navigation;
      if (rootNav && typeof rootNav.replace === 'function') {
        rootNav.replace('Login');
      } else {
        let rootTop: any = navigation;
        while (rootTop && typeof rootTop.getParent === 'function' && rootTop.getParent()) {
          rootTop = rootTop.getParent();
        }
        if (rootTop && typeof rootTop.navigate === 'function') {
          rootTop.navigate('Login');
        } else {
          navigation.navigate('Login');
        }
      }
      return;
    }
    try {
      const response = await fetch(`${ipAddress}/data-pengguna`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setUser(data.user);
      } else {
        Alert.alert('Error', data.message || 'Failed to fetch user data');
        {
          const rootNav = (navigation as any).getParent ? (navigation as any).getParent() : navigation;
          if (rootNav && typeof rootNav.replace === 'function') {
            rootNav.replace('Login');
          } else {
            let rootTop: any = navigation;
            while (rootTop && typeof rootTop.getParent === 'function' && rootTop.getParent()) {
              rootTop = rootTop.getParent();
            }
            if (rootTop && typeof rootTop.navigate === 'function') {
              rootTop.navigate('Login');
            } else {
              navigation.navigate('Login');
            }
          }
        }
      }
    } catch (error) {
      Alert.alert('Error', `An error occurred: ${error}`);
    } finally {
      setLoading(false);
    }
  }, [navigation]);

  // Fetch user's saldo
  const fetchSaldoUser = useCallback(async () => {
    setLoadingSaldo(true);
    // try both keys for compatibility
    const token = (await AsyncStorage.getItem('userToken')) || (await AsyncStorage.getItem('user_token'));

    try {
      const response = await fetch(`${ipAddress}/get-saldo`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      const res = await response.json();

      if (response.ok) {
        const data = res.data;
        setJumlahSaldo(data?.jumlahsaldo ?? 0);
      }
    } catch (error) {
      Alert.alert('Error', `An error occurred: ${error}`);
    } finally {
      setLoadingSaldo(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchUserProfile();
      fetchSaldoUser();
    }, [fetchUserProfile, fetchSaldoUser])
  );

  if (loading) {
    return (
      <LinearGradient
        colors={['#6a11cb', '#2575fc']}
        style={styles.loadingContainer}
      >
        <Text style={styles.loadingText}>Loading...</Text>
      </LinearGradient>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <LinearGradient
        colors={['#6a3093', '#a044ff']}
        style={styles.headerSaldo}
      >
        <View style={styles.headerContainer}>
          <View>
            <Text style={styles.saldoText}>Saldo</Text>
            <View style={styles.saldoRow}>
              {loadingSaldo ? (
                <ActivityIndicator size="small" color="#fff" style={styles.saldoLoadingIndicator} />
              ) : null}
              <Text style={styles.saldoAmount}>{loadingSaldo ? 'Memuat...' : `Rp ${jumlahSaldo.toLocaleString('id-ID')}`}</Text>
            </View>
          </View>
          <Image
            source={require('../../../assets/images/p.png')}
            style={styles.logo}
          />
        </View>
        <View style={styles.buttonContainer}>
          <View style={styles.menuItemSpacing}>
            <TouchableOpacity
              style={styles.button}
              onPress={() => navigation.navigate('MintaUang')}
            >
              <Ionicons name="cash-outline" size={20} color="white" />
            </TouchableOpacity>
            <Text style={styles.buttonText}>Minta</Text>
          </View>
          <View style={styles.menuItemSpacing}>
            <TouchableOpacity
              style={styles.button}
              onPress={() => navigation.navigate('KirimUang')}
            >
              <Ionicons name="send-outline" size={20} color="white" />
            </TouchableOpacity>
            <Text style={styles.buttonText}>Kirim</Text>
          </View>
        </View>
      </LinearGradient>

      <LinearGradient
        colors={['#efeef0', '#ffffff']}
        style={styles.menuContainer}
      >
        <Text style={styles.menuTextHeader}>Pilih Menu</Text>
        <View style={styles.menuContent}>
          <TouchableOpacity onPress={() => navigation.navigate('MasukUangPage')}>
            <Image
              source={require('../../../assets/images/uangmasuk.png')}
              style={styles.menuIcon}
            />
            <Text style={styles.menuText}>Masuk</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('KasKeluarPage')}>
            <Image
              source={require('../../../assets/images/moneyout.png')}
              style={styles.menuIcon}
            />
            <Text style={styles.menuText}>Keluar</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Laporan')}>
            <Image
              source={require('../../../assets/images/laporan.png')}
              style={styles.menuIcon}
            />
            <Text style={styles.menuText}>Laporan</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e7e2e2',
  },
  headerSaldo: {
    marginVertical: 20,
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 10,
    elevation: 3,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  saldoText: {
    color: 'white',
    fontSize: 18,
  },
  saldoAmount: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  logo: {
    width: 90,
    height: 40,
    elevation: 3,
  },
  saldoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saldoLoadingIndicator: {
    marginRight: 8,
  },
  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 30,
    backgroundColor: '#bdbbbb',
    padding: 10,
    borderRadius: 50,
  },
  buttonText: {
    color: 'white',
    marginTop: 3,
  },
  menuContainer: {
    marginVertical: 20,
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 10,
    elevation: 3,
  },
  menuTextHeader: {
    fontSize: 16,
    fontWeight: 'bold',
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    paddingBottom: 10,
  },
  menuContent: {
    flexDirection: 'row',
    marginTop: 10,
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  menuItemSpacing: {
    marginLeft: 20,
  },
  menuIcon: {
    width: 50,
    height: 50,
    marginBottom: 3,
  },
  menuText: {
    textAlign: 'center',
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});