import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Appbar } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ipAddress } from '../../IpPublic';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

type RootStackParamList = {
  AddKasKeluar: undefined;
  KasKeluarPage: undefined;
};

type Props = NativeStackScreenProps<RootStackParamList, 'AddKasKeluar'>;

export default function AddKasKeluar({ navigation, route }: Props) {
  const existing = (route && (route as any).params && (route as any).params.item) || null;
  const [tanggal, setTanggal] = useState(existing?.tanggal ? (new Date(existing.tanggal)).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
  const [keterangan, setKeterangan] = useState(existing?.keterangan || '');
  const [jumlah, setJumlah] = useState(existing ? String(existing.jumlahuang || existing.jumlah || '') : '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!tanggal || !keterangan || !jumlah) {
      Alert.alert('Validasi', 'Silakan isi Tanggal, Keterangan, dan Jumlah');
      return;
    }

    if (isNaN(Number(jumlah)) || Number(jumlah) <= 0) {
      Alert.alert('Validasi', 'Jumlah harus berupa angka lebih dari 0');
      return;
    }

    setSubmitting(true);
    const token = (await AsyncStorage.getItem('user_token')) || (await AsyncStorage.getItem('userToken')) || '';

    if (!token) {
      Alert.alert('Gagal', 'Token tidak ditemukan. Silakan login ulang.');
      setSubmitting(false);
      return;
    }

    console.log('📌 AddKasKeluar - Token:', token.substring(0, 20) + '...');

    // Standard payload format that backend expects
    const createUpdatePayload = { tgl: tanggal, jmluang: Number(jumlah), ket: keterangan };
    console.log('📌 Payload:', createUpdatePayload);

    // If editing existing item
    if (existing) {
      const notrans = existing.notrans;
      if (!notrans) {
        Alert.alert('Gagal', 'Nomor transaksi tidak ditemukan untuk edit');
        setSubmitting(false);
        return;
      }

      const updateEndpoints = [
        { method: 'PUT', url: `${ipAddress}/kaskeluar/${notrans}/edit` },
      ];

      try {
        let lastErr: any = null;
        for (const endpoint of updateEndpoints) {
          try {
            console.log(`📌 Trying ${endpoint.method}`, endpoint.url, createUpdatePayload);
            const res = await fetch(endpoint.url, {
              method: endpoint.method,
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                Authorization: token ? `Bearer ${token}` : '',
              },
              body: JSON.stringify(createUpdatePayload),
            });

            const txt = await res.text();
            let data: any = null;
            try { data = JSON.parse(txt); } catch(e) { data = null; }

            console.log(`📌 ${endpoint.method} ${endpoint.url}:`, { status: res.status, body: txt, parsed: data });

            if (res.ok) {
              // Normalize updated item
              const updated = (data && data.data) || (data && data.updated) || data || createUpdatePayload;
              const norm = {
                id: updated.id || null,
                notrans: updated.notrans_2210018 || updated.notrans || notrans,
                tanggal: updated.tanggal_2210018 || updated.tanggal || createUpdatePayload.tgl,
                keterangan: updated.keterangan_2210018 || updated.keterangan || createUpdatePayload.ket,
                jumlahuang: updated.jumlahuang_2210018 || updated.jumlahuang || updated.jmluang || createUpdatePayload.jmluang,
                raw: updated,
              };
              Alert.alert('Berhasil', 'Data kas keluar berhasil diperbarui', [
                {
                  text: 'OK',
                  onPress: () => {
                    try {
                      navigation.navigate({ name: 'KasKeluarPage', params: { updatedItem: norm }, merge: true } as any);
                    } catch (e) {}
                  },
                },
              ]);
              return;
            } else if (res.status === 404 || res.status === 405 || res.status === 403) {
              lastErr = { endpoint: endpoint.url, method: endpoint.method, status: res.status, body: txt };
              continue;
            } else {
              const message = (data && data.message) || txt || `Request failed with status ${res.status}`;
              console.warn(`Update failed on ${endpoint.method} ${endpoint.url}`, { status: res.status, message });
              lastErr = { endpoint: endpoint.url, method: endpoint.method, status: res.status, message };
              continue;
            }
          } catch (err) {
            lastErr = err;
            continue;
          }
        }

        console.error('All update endpoints failed', lastErr);
        Alert.alert('Gagal', `Update gagal. Terakhir: ${lastErr?.body || lastErr?.message || lastErr}`);
        return;
      } catch (e) {
        Alert.alert('Error', 'Terjadi kesalahan jaringan');
        console.error(e);
      } finally {
        setSubmitting(false);
      }
    }

    // Create new item
    const endpoints = [
      { method: 'POST', url: `${ipAddress}/kaskeluar` },
      { method: 'POST', url: `${ipAddress}/kaskeluar/create` },
    ];

    try {
      let lastError: any = null;
      for (const endpoint of endpoints) {
        try {
          console.log(`📌 Trying ${endpoint.method}`, endpoint.url, createUpdatePayload);
          const response = await fetch(endpoint.url, {
            method: endpoint.method,
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              Authorization: token ? `Bearer ${token}` : '',
            },
            body: JSON.stringify(createUpdatePayload),
          });

          const text = await response.text();
          let data: any = null;
          try {
            data = JSON.parse(text);
          } catch (e) {
            data = null;
          }

          console.log(`📌 ${endpoint.method} ${endpoint.url}:`, { status: response.status, body: text, parsed: data });
          
          // Check for error in response first (even if status 200)
          if (data && (data.error || data.message === 'No query results for model' || (data.status && data.status !== 'success'))) {
            const errorMsg = data.error || data.message || data.msg || 'Unknown error';
            console.warn(`⚠️ Response error (status ${response.status}):`, errorMsg);
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, message: errorMsg };
            continue;
          }
          
          const created = (data && data.data) || (data && data.created) || data || null;
          if ((response.status === 201 || response.status === 200) && created && (created.id || created.notrans || created.notrans_2210018)) {
            const norm = {
              id: created.id || created.id_2210018 || created.notrans_2210018 || `local_${Date.now()}`,
              notrans: created.notrans_2210018 || created.notrans || created.no || `notrans_${Date.now()}`,
              tanggal: created.tanggal_2210018 || created.tanggal || created.created_at || createUpdatePayload.tgl,
              keterangan: created.keterangan_2210018 || created.keterangan || createUpdatePayload.ket,
              jumlahuang: created.jumlahuang_2210018 || created.jumlahuang || created.jmluang || createUpdatePayload.jmluang,
              raw: created,
            };
            Alert.alert('Berhasil', 'Data kas keluar berhasil ditambahkan', [
              {
                text: 'OK',
                onPress: () => {
                  try {
                    navigation.navigate({ name: 'KasKeluarPage', params: { newItem: norm }, merge: true } as any);
                  } catch (e) {
                    // ignore
                  }
                },
              },
            ]);
            return;
          } else if (response.ok && created && (created.notrans || created.notrans_2210018)) {
            const norm = {
              id: created.id || created.id_2210018 || created.notrans_2210018 || `local_${Date.now()}`,
              notrans: created.notrans_2210018 || created.notrans || created.no || `notrans_${Date.now()}`,
              tanggal: created.tanggal_2210018 || created.tanggal || created.created_at || createUpdatePayload.tgl,
              keterangan: created.keterangan_2210018 || created.keterangan || createUpdatePayload.ket,
              jumlahuang: created.jumlahuang_2210018 || created.jumlahuang || created.jmluang || createUpdatePayload.jmluang,
              raw: created,
            };
            Alert.alert('Berhasil', 'Data kas keluar berhasil ditambahkan', [
              {
                text: 'OK',
                onPress: () => {
                  try {
                    navigation.navigate({ name: 'KasKeluarPage', params: { newItem: norm }, merge: true } as any);
                  } catch (e) {}
                },
              },
            ]);
            return;
          } else if (response.status >= 500) {
            // Server error — capture full response for debugging
            const errorMsg = (data && (data.message || data.error || data.msg)) || text || `Server error (500+)`;
            console.error(`❌ Server error (status ${response.status}):`, text);
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, message: errorMsg, fullResponse: text };
            continue;
          } else if (response.status >= 400) {
            // Client error
            const errorMsg = (data && (data.message || data.error || data.msg)) || text || `Request error (${response.status})`;
            console.warn(`⚠️ Request error (status ${response.status}):`, errorMsg);
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, message: errorMsg };
            continue;
          } else {
            const message = (data && (data.message || data.msg || data.error)) || text || `Request failed with status ${response.status}`;
            console.warn(`❌ Create failed on ${endpoint.method} ${endpoint.url}`, { status: response.status, message, data });
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, message };
            continue;
          }
        } catch (err) {
          lastError = err;
          continue;
        }
      }

      console.error('❌ All endpoints failed', lastError);
      const errMsg = lastError?.message || lastError?.body || JSON.stringify(lastError);
      Alert.alert('Gagal', `${errMsg}`);
    } catch (e) {
      const errMsg = (e as any)?.message || String(e);
      Alert.alert('Error', `Jaringan error: ${errMsg}`);
      console.error('❌ Network error:', e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={existing ? 'Edit Kas Keluar' : 'Tambah Kas Keluar'} />
      </Appbar.Header>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.form}>
          <Text style={styles.label}>Tanggal</Text>
          <TextInput value={tanggal} onChangeText={setTanggal} style={styles.input} placeholder="YYYY-MM-DD" />

          <Text style={styles.label}>Keterangan</Text>
          <TextInput value={keterangan} onChangeText={setKeterangan} style={styles.input} placeholder="Keterangan" />

          <Text style={styles.label}>Jumlah (Rp)</Text>
          <TextInput value={jumlah} onChangeText={setJumlah} style={styles.input} placeholder="0" keyboardType="numeric" />

          <TouchableOpacity style={[styles.button, submitting && { opacity: 0.6 }]} onPress={handleSubmit} disabled={submitting}>
            <Text style={styles.buttonText}>{submitting ? 'Menyimpan...' : 'Simpan'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { padding: 16 },
  label: { fontWeight: '600', marginTop: 10 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 6, padding: 10, marginTop: 6 },
  button: { backgroundColor: '#FF4757', padding: 12, borderRadius: 8, marginTop: 20, alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: '600' },
});
