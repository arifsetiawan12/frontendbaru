import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Alert } from 'react-native';
import { Appbar, FAB, List } from 'react-native-paper';
import { ipAddress } from '../../IpPublic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, NavigationProp } from '@react-navigation/native';

type RootStackParamList = {
  HomePage: undefined;
  AddKasMasuk: undefined;
  DetailKasMasuk: { item: any } | undefined;
};

type Props = {
  navigation: NavigationProp<RootStackParamList>;
  route?: any;
};

export default function MasukUangPage({ navigation, route }: Props) {
  // ===== STATE =====
  const [kasMasuk, setKasMasuk] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // ===== FETCH DATA =====
  const fetchKasMasuk = async () => {
    const token = (await AsyncStorage.getItem('user_token')) || (await AsyncStorage.getItem('userToken')) || '';

    try {
      const response = await fetch(`${ipAddress}/kasmasuk/data`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
      });

      const text = await response.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch (e) {
        data = null;
      }

      if (response.ok) {
        const list = (data?.data || []).map((it: any) => ({
          id: it.id || it.notrans || it.no || it.id_2210018 || null,
          notrans: it.notrans || it.notrans_2210018 || it.no || '',
          tanggal: it.tanggal || it.tanggal_2210018 || it.created_at || '',
          keterangan: it.keterangan || it.keterangan_2210018 || it.deskripsi || '',
          jumlahuang: it.jumlahuang || it.jumlahuang_2210018 || it.jmluang || 0,
          raw: it,
        }));

        // Jika ada newItem di params, gabungkan supaya cepat terlihat
        if (route && route.params && route.params.newItem) {
          const it = route.params.newItem;
          const newItem = {
            id: it.id || it.notrans || it.no || it.id_2210018 || null,
            notrans: it.notrans || it.notrans_2210018 || it.no || '',
            tanggal: it.tanggal || it.tanggal_2210018 || it.created_at || '',
            keterangan: it.keterangan || it.keterangan_2210018 || it.deskripsi || '',
            jumlahuang: it.jumlahuang || it.jumlahuang_2210018 || it.jmluang || 0,
            raw: it,
          };
          // Filter out duplicates by notrans (which is always non-empty) OR by id if available
          const filteredList = list.filter(p => {
            if (newItem.notrans && p.notrans === newItem.notrans) return false;
            if (newItem.id && p.id === newItem.id) return false;
            return true;
          });
          setKasMasuk([newItem, ...filteredList]);
          // clear param so it won't be added again
          navigation.setParams({ newItem: undefined });
        } else if (route && route.params && route.params.updatedItem) {
          // Handle updated item: replace in list by id or notrans
          const it = route.params.updatedItem;
          const updated = {
            id: it.id || it.notrans || it.no || it.id_2210018 || null,
            notrans: it.notrans || it.notrans_2210018 || it.no || '',
            tanggal: it.tanggal || it.tanggal_2210018 || it.created_at || '',
            keterangan: it.keterangan || it.keterangan_2210018 || it.deskripsi || '',
            jumlahuang: it.jumlahuang || it.jumlahuang_2210018 || it.jmluang || 0,
            raw: it,
          };
          setKasMasuk(prev => {
            // Find by notrans first (more reliable), then by id
            let idx = prev.findIndex(p => updated.notrans && p.notrans === updated.notrans);
            if (idx < 0 && updated.id) {
              idx = prev.findIndex(p => p.id === updated.id);
            }
            if (idx >= 0) {
              const newList = [...prev];
              newList[idx] = updated;
              return newList;
            }
            return prev;
          });
          navigation.setParams({ updatedItem: undefined });
        } else if (route && route.params && route.params.deletedId) {
          // Handle deleted item: remove from list by id
          const deletedId = route.params.deletedId;
          setKasMasuk(prev => prev.filter(p => p.id !== deletedId));
          navigation.setParams({ deletedId: undefined });
        } else {
          setKasMasuk(list);
        }
      } else {
        const message = (data && data.message) || text || `Fetch failed: ${response.status}`;
        console.warn('Failed to fetch data', message);
        Alert.alert('Gagal', message);
      }
    } catch (error) {
      console.error('Error fetching data', error);
      Alert.alert('Error fetching data', String(error));
    } finally {
      setLoading(false);
    }
  };

  // ===== LOAD SAAT HALAMAN AKTIF =====
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchKasMasuk();
    }, [route?.params?.newItem, route?.params?.updatedItem, route?.params?.deletedId])
  );

  // ===== FORMAT TANGGAL =====
  const formatTanggal = (tanggal: string) => {
    const date = new Date(tanggal);

    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    };

    return new Intl.DateTimeFormat('id-ID', options).format(date);
  };

  // ===== RENDER ITEM =====
  const renderItem = ({ item }: any) => (
    <List.Item
      title={`No.Ref: ${item.notrans}`}
      description={
        <View>
          <Text style={styles.dateText}>
            Tanggal: {formatTanggal(item.tanggal)}
          </Text>
          <Text style={styles.keteranganText}>
            Keterangan: {item.keterangan}
          </Text>
        </View>
      }
      right={() => (
        <Text style={styles.amountText}>
          Rp {item.jumlahuang.toLocaleString('id-ID')}
        </Text>
      )}
      style={styles.listItem}
      onPress={() => navigation.navigate('DetailKasMasuk', { item })}
    />
  );

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Data Kas Masuk" />
        <Appbar.Action
          icon="home"
          onPress={() => navigation.replace('HomePage')}
        />
      </Appbar.Header>

      <View style={{ padding: 10 }}>
        {loading ? (
          <Text style={styles.loadingText}>Loading...</Text>
        ) : (
          <FlatList
            data={kasMasuk}
            keyExtractor={(item, index) => {
              // Use notrans as primary key (should be unique from backend)
              if (item.notrans) return `masuk_${item.notrans}`;
              // Fall back to id if available
              if (item.id) return `masuk_${item.id}`;
              // Last resort: use index with timestamp to ensure uniqueness
              return `masuk_${index}_${Date.now()}`;
            }}
            renderItem={renderItem}
            contentContainerStyle={styles.flatListContentContainer}
            keyboardShouldPersistTaps="handled"
          />
        )}
      </View>

      <FAB
        icon="plus"
        color="#fff"
        style={styles.fab}
        onPress={() => navigation.navigate('AddKasMasuk')}
      />
    </View>
  );
}

// ===== STYLE SESUAI MODUL =====
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingText: {
    fontSize: 18,
    textAlign: 'center',
    marginTop: 20,
    color: 'white',
  },
  listItem: {
    backgroundColor: '#ffffff',
    marginBottom: 10,
    borderRadius: 8,
    padding: 10,
    elevation: 2,
  },
  amountText: {
    fontWeight: 'bold',
    color: '#4CAF50',
    fontSize: 16,
    textAlign: 'right',
  },
  dateText: {
    fontSize: 13,
    color: '#333333',
    fontWeight: 'bold',
  },
  keteranganText: {
    fontSize: 12,
    color: '#888888',
    marginTop: 5,
  },
  fab: {
    backgroundColor: '#5100b5',
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
    elevation: 5,
  },
  flatListContentContainer: {
    paddingBottom: 100,
  },
});
