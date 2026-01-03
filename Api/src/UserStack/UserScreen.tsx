import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Ionicons from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ipAddress, ipsaja } from '../../IpPublic';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FAB } from 'react-native-elements';



type UserStackParamList = {
  UserScreen: undefined;
  ChangePasswordScreen: undefined;
  FormGantiFoto: undefined;
};

type UserScreenNavProp = NativeStackNavigationProp<UserStackParamList, 'UserScreen'>;

interface UserData {
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  created_at?: string;
}

export default function UserScreen() {
  const navigation = useNavigation<UserScreenNavProp>();
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  const fetchUserProfile = async () => {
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
        console.log('Fetched avatar from API:', data.user?.avatar);
        setUserData(data.user);

        // Preserve local cached or uploaded override if API response doesn't yet include the updated path
        try {
          // Determine per-user override key based on server-provided uid (if any)
          const uid = data.user?.id || data.user?.email || data.user?.name || null;
          let perOverride: string | null = null;
          if (uid) {
            perOverride = await AsyncStorage.getItem(`uploaded_avatar_${uid}`);
          }
          const legacyOverride = await AsyncStorage.getItem('uploaded_avatar');

          // If server returned a confirmed avatar, use it and try to remove overrides if they match
          if (data.user?.avatar) {
            setAvatarUri(`${ipsaja.replace('/api', '')}${data.user.avatar}?t=${Date.now()}`);
            // Merge and store server data
            await AsyncStorage.setItem('user_data', JSON.stringify(data.user));

            // Try removing legacy override if it matches server avatar
            try {
              if (legacyOverride) {
                const normServer = data.user.avatar.startsWith('/') ? data.user.avatar : '/' + data.user.avatar;
                if (normServer === legacyOverride || legacyOverride.endsWith(normServer) || normServer.endsWith(legacyOverride)) {
                  await AsyncStorage.removeItem('uploaded_avatar');
                  console.log('Removed uploaded_avatar override because server now returns avatar');
                }
              }

              // Remove per-user override if it matches server avatar
              if (perOverride) {
                const normServer = data.user.avatar.startsWith('/') ? data.user.avatar : '/' + data.user.avatar;
                if (normServer === perOverride || perOverride.endsWith(normServer) || normServer.endsWith(perOverride)) {
                  const key = `uploaded_avatar_${uid}`;
                  await AsyncStorage.removeItem(key);
                  console.log('Removed per-user uploaded_avatar override because server now returns avatar');
                }
              }
            } catch (e) {
              console.warn('Error checking/removing uploaded_avatar override', e);
            }

          } else if (perOverride || legacyOverride) {
            // Server has not returned avatar yet — prefer stored override (per-user first)
            const chosen = perOverride || legacyOverride;
            const uri = chosen.startsWith('http') ? chosen : `${ipsaja.replace('/api', '')}${chosen}`;
            setAvatarUri(`${uri}?t=${Date.now()}`);
            // Merge server data but keep avatar from override
            const merged = { ...data.user, avatar: chosen };
            await AsyncStorage.setItem('user_data', JSON.stringify(merged));
            console.log('Used uploaded_avatar override because server did not return avatar yet');

          } else {
            // No avatar anywhere
            setAvatarUri(null);
            await AsyncStorage.setItem('user_data', JSON.stringify(data.user));
          }
        } catch (e) {
          console.warn('Error merging cached user_data:', e);
          if (data.user?.avatar) {
            setAvatarUri(`${ipsaja.replace('/api', '')}${data.user.avatar}?t=${Date.now()}`);
          } else {
            setAvatarUri(null);
          }
        }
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
  };

  useFocusEffect(
    React.useCallback(() => {
      (async () => {
        try {
          // Prefer a persistent per-user override if present (saved on upload)
          const stored = await AsyncStorage.getItem('user_data');
          let override: string | null = null;
          try {
            if (stored) {
              const parsed = JSON.parse(stored);
              const uid = parsed?.id || parsed?.email || parsed?.name || null;
              if (uid) {
                const key = `uploaded_avatar_${uid}`;
                const v = await AsyncStorage.getItem(key);
                if (v) override = v;
              }
            }
          } catch (e) {
            console.warn('Error reading per-user uploaded_avatar', e);
          }

          // fallback to legacy key
          if (!override) override = await AsyncStorage.getItem('uploaded_avatar');

          if (override) {
            const uri = override.startsWith('http')
              ? override
              : `${ipsaja.replace('/api', '')}${override}`;
            setAvatarUri(`${uri}?t=${Date.now()}`);
            console.log('Using uploaded_avatar override:', override);
          } else {
            if (stored) {
              const parsed = JSON.parse(stored);
              if (parsed.avatar) {
                const uri = parsed.avatar.startsWith('http')
                  ? parsed.avatar
                  : `${ipsaja.replace('/api', '')}${parsed.avatar}`;
                setAvatarUri(`${uri}?t=${Date.now()}`);
              } else {
                setAvatarUri(null);
              }
            }
          }
        } catch (e) {
          console.warn('Failed to read cached user_data/on-focus override', e);
        }

        await fetchUserProfile();
      })();
    }, [])
  );

  const handleLogout = () => {
    Alert.alert('Logout', 'Apakah Anda yakin ingin logout?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.removeItem('user_token');
          await AsyncStorage.removeItem('user_data');

          // Navigate ke Welcome screen melalui root navigator
          const rootNavigation = navigation.getParent()?.getParent();
          if (rootNavigation) {
            rootNavigation.reset({
              index: 0,
              routes: [{ name: 'Welcome' }],
            });
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Memuat profil...</Text>
      </View>
    );
  }

  const defaultAvatar = require('../../../assets/images/arip.jpg');

  return (
    <LinearGradient colors={['#313647', '#435663']} style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profil Saya</Text>
        </View>

        <View style={styles.profileCard}>
          <TouchableOpacity
            style={styles.avatarContainer}
            onPress={() => navigation.navigate('FormGantiFoto')}
            activeOpacity={0.7}
          >
            {avatarUri ? (
              <Image
                source={{ uri: avatarUri }}
                style={styles.avatar}
                defaultSource={defaultAvatar}
              />
            ) : (
              <Image source={defaultAvatar} style={styles.avatar} />
            )}
            <View style={styles.avatarBadge}>
              <Ionicons name="camera" size={16} color="#FFF8D4" />
            </View>
          </TouchableOpacity>

          <Text style={styles.userName}>{userData?.name || 'User'}</Text>
          <Text style={styles.userEmail}>{userData?.email || 'Email tidak tersedia'}</Text>

          {userData?.phone && (
            <View style={styles.phoneContainer}>
              <Ionicons name="call-outline" size={16} color="#666" />
              <Text style={styles.userPhone}>{userData.phone}</Text>
            </View>
          )}

          {userData?.created_at && (
            <View style={styles.joinDateContainer}>
              <Ionicons name="calendar-outline" size={14} color="#666" />
              <Text style={styles.joinDate}>
                Bergabung {new Date(userData.created_at).toLocaleDateString('id-ID', {
                  year: 'numeric',
                  month: 'long',
                })}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.menuContainer}>


          <TouchableOpacity style={styles.menuItem} onPress={handleLogout}>
            <View style={[styles.menuIcon, { backgroundColor: '#FF4757' + '20' }]}>
              <Ionicons name="log-out-outline" size={20} color="#FF4757" />
            </View>
            <Text style={[styles.menuText, { color: '#FF4757' }]}>Keluar</Text>
            <Ionicons name="chevron-forward" size={20} color="#FF4757" />
          </TouchableOpacity>
        </View>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Versi Aplikasi 1.0.0</Text>
          <Text style={styles.versionSubtext}>© 2025 ArifFrontend</Text>
        </View>
      </ScrollView>

      <FAB
        color="#caacef"
        icon={<Ionicons name="pencil" size={24} color="black" />}
        placement="right"
        onPress={() => navigation.navigate('ChangePasswordScreen')}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#313647',
  },
  loadingText: {
    color: '#FFF8D4',
    fontSize: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 25,
    marginHorizontal: 20,
    marginBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 15,
  },
  avatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    borderColor: '#FFF8D4',
  },
  avatarBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: '#313647',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  phoneContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  userPhone: {
    fontSize: 14,
    color: '#666',
    marginLeft: 5,
  },
  joinDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 15,
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginTop: 5,
  },
  joinDate: {
    fontSize: 12,
    color: '#666',
    marginLeft: 5,
  },
  menuContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    marginHorizontal: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F3F4',
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  menuText: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  versionContainer: {
    alignItems: 'center',
    paddingBottom: 30,
  },
  versionText: {
    fontSize: 12,
    color: '#FFFFFF90',
    marginBottom: 2,
  },
  versionSubtext: {
    fontSize: 10,
    color: '#FFFFFF70',
  },
});

