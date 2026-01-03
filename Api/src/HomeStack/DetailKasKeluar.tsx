import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { Appbar, Button } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ipAddress } from '../../IpPublic';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

type RootStackParamList = {
  DetailKasKeluar: { item: any };
  KasKeluarPage: undefined;
};

type Props = NativeStackScreenProps<RootStackParamList, 'DetailKasKeluar'>;

export default function DetailKasKeluar({ navigation, route }: Props) {
  const { item } = route.params;
  const [loading, setLoading] = useState(false);

  const notrans = item.notrans || item.notrans_2210018 || item.no;

  const handleDelete = () => {
    Alert.alert('Konfirmasi', 'Hapus data kas keluar ini?', [
      {
        text: 'Batal',
        onPress: () => { },
        style: 'cancel',
      },
      {
        text: 'Hapus',
        onPress: async () => {
          setLoading(true);
          const token = (await AsyncStorage.getItem('user_token')) || (await AsyncStorage.getItem('userToken')) || '';

          const deleteEndpoints = [
            `${ipAddress}/kaskeluar/${notrans}/delete`,
          ];

          try {
            let lastError: any = null;
            for (const url of deleteEndpoints) {
              try {
                const res = await fetch(url, {
                  method: 'DELETE',
                  headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    Authorization: token ? `Bearer ${token}` : '',
                  },
                });

                const txt = await res.text();
                let data: any = null;
                try { data = JSON.parse(txt); } catch(e) { data = null; }

                if (res.ok) {
                  Alert.alert('Berhasil', 'Data berhasil dihapus', [
                    {
                      text: 'OK',
                      onPress: () => {
                        try {
                          navigation.navigate({ name: 'KasKeluarPage', params: { deletedNotrans: notrans }, merge: true } as any);
                        } catch (e) {}
                      },
                    },
                  ]);
                  return;
                } else if (res.status === 404) {
                  lastError = { url, status: res.status, body: txt };
                  continue;
                } else {
                  const message = (data && data.message) || txt || `Request failed with status ${res.status}`;
                  console.warn('Delete failed', { url, status: res.status, message });
                  lastError = { url, status: res.status, message };
                  continue;
                }
              } catch (err) {
                lastError = err;
                continue;
              }
            }

            console.error('Delete failed', lastError);
            Alert.alert('Gagal', 'Hapus gagal. ' + (lastError?.message || 'Periksa endpoint di server'));
          } finally {
            setLoading(false);
          }
        },
        style: 'destructive',
      },
    ]);
  };

  const handleEdit = () => {
    navigation.navigate('AddKasKeluar' as any, { item });
  };

  const formatTanggal = (tanggal: string) => {
    const date = new Date(tanggal);
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    };
    return new Intl.DateTimeFormat('id-ID', options).format(date);
  };

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Detail Kas Keluar" />
      </Appbar.Header>

      <ScrollView style={styles.content}>
        <View style={styles.card}>
          <Text style={styles.title}>No.Ref: {notrans}</Text>
          <Text style={styles.date}>Tanggal: {formatTanggal(item.tanggal)}</Text>

          <View style={styles.row}>
            <Text style={styles.label}>Jumlah:</Text>
            <Text style={styles.amountText}>
              -Rp {item.jumlahuang.toLocaleString('id-ID')}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Keterangan:</Text>
            <Text style={styles.value}>{item.keterangan}</Text>
          </View>

          <View style={styles.actionContainer}>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#FF4757' }]} onPress={handleDelete} disabled={loading}>
              {loading ? <ActivityIndicator color="white" /> : <Text style={styles.actionText}>Hapus</Text>}
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#6a1b9a' }]} onPress={handleEdit}>
              <Text style={styles.actionText}>Edit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

import { TouchableOpacity } from 'react-native';

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  card: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 16,
    elevation: 2,
  },
  title: { fontSize: 18, fontWeight: 'bold', marginBottom: 8 },
  date: { fontSize: 14, color: '#666', marginBottom: 16 },
  row: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  value: { fontSize: 14, color: '#333' },
  amountText: { fontSize: 16, fontWeight: 'bold', color: '#FF4757' },
  actionContainer: { flexDirection: 'row', marginTop: 24, gap: 12 },
  actionBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  actionText: { color: 'white', fontWeight: '600', fontSize: 14 },
});
