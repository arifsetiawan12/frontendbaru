import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Appbar } from 'react-native-paper';
import { ipAddress } from '../../IpPublic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

type RootStackParamList = {
  MasukUangPage: undefined;
  DetailKasMasuk: { item: any };
  AddKasMasuk: { item?: any } | undefined;
};

type Props = NativeStackScreenProps<RootStackParamList, 'DetailKasMasuk'>;

export default function DetailKasMasuk({ navigation, route }: Props) {
  const item = route.params?.item || {};
  const [loading, setLoading] = useState(false);

  const id = item.id || item.notrans || item.no || null;

  const formatTanggal = (tanggal: string) => {
    try {
      const d = new Date(tanggal);
      return d.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) {
      return tanggal;
    }
  };

  const handleDelete = () => {
    Alert.alert('Konfirmasi', 'Hapus data kas masuk ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          if (!id) {
            Alert.alert('Gagal', 'ID tidak ditemukan');
            return;
          }
          setLoading(true);
          const token = (await AsyncStorage.getItem('user_token')) || (await AsyncStorage.getItem('userToken')) || '';
          const endpoints = [
            `${ipAddress}/kasmasuk/${id}/delete`,
          ];

          let lastError: any = null;
          for (const url of endpoints) {
            try {
              const res = await fetch(url, {
                method: 'DELETE',
                headers: {
                  Accept: 'application/json',
                  'Content-Type': 'application/json',
                  Authorization: token ? `Bearer ${token}` : '',
                },
              });

              if (res.ok) {
                Alert.alert('Berhasil', 'Data berhasil dihapus', [
                  {
                    text: 'OK',
                    onPress: () => {
                      try {
                        navigation.navigate({ name: 'MasukUangPage', params: { deletedId: id }, merge: true } as any);
                      } catch (e) {}
                    },
                  },
                ]);
                return;
              } else if (res.status === 404) {
                lastError = { url, status: res.status };
                continue;
              } else {
                const txt = await res.text();
                let d = null;
                try { d = JSON.parse(txt); } catch(e){ d = null; }
                const message = (d && d.message) || txt || `Request failed: ${res.status}`;
                Alert.alert('Gagal', message);
                setLoading(false);
                return;
              }
            } catch (err) {
              lastError = err;
              continue;
            }
          }

          setLoading(false);
          console.error('Delete failed', lastError);
          Alert.alert('Gagal', 'Hapus gagal. ' + (lastError?.message || 'Periksa endpoint di server'));
        },
      },
    ]);
  };

  const handleEdit = () => {
    navigation.navigate('AddKasMasuk' as any, { item });
  };

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Detail Kas Masuk" />
      </Appbar.Header>

      <View style={styles.card}>
        <Text style={styles.title}>No.Ref: {item.notrans || item.no || item.id}</Text>
        <Text style={styles.subtitle}>Tanggal: {formatTanggal(item.tanggal || item.created_at || '')}</Text>
        <Text style={styles.amount}>Jumlah: Rp {Number(item.jumlahuang || item.jumlah || 0).toLocaleString('id-ID')}</Text>
        <Text style={styles.ket}>Keterangan: {item.keterangan || item.deskripsi || ''}</Text>

        <View style={styles.actions}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#FF4757' }]} onPress={handleDelete} disabled={loading}>
            {loading ? <ActivityIndicator color="white" /> : <Text style={styles.actionText}>Hapus</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#6a1b9a' }]} onPress={handleEdit}>
            <Text style={styles.actionText}>Edit</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { backgroundColor: '#fff', margin: 12, padding: 12, borderRadius: 8, elevation: 2 },
  title: { fontWeight: '700', fontSize: 16 },
  subtitle: { color: '#666', marginTop: 6 },
  amount: { color: '#2e7d32', fontWeight: '700', marginTop: 8 },
  ket: { marginTop: 8, color: '#444' },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
  actionBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, marginLeft: 8 },
  actionText: { color: 'white', fontWeight: '700' },
});