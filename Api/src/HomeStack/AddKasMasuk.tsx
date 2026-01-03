import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Appbar } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ipAddress } from '../../IpPublic';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

type RootStackParamList = {
  AddKasMasuk: undefined;
  MasukUangPage: undefined;
};

type Props = NativeStackScreenProps<RootStackParamList, 'AddKasMasuk'>;

export default function AddKasMasuk({ navigation, route }: Props) {
  const existing = (route && (route as any).params && (route as any).params.item) || null;
  const [tanggal, setTanggal] = useState(existing?.tanggal ? (new Date(existing.tanggal)).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
  const [keterangan, setKeterangan] = useState(existing?.keterangan || '');
  const [jumlah, setJumlah] = useState(existing ? String(existing.jumlahuang || existing.jumlah || '') : '');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!keterangan || !jumlah) {
      Alert.alert('Validasi', 'Silakan isi Tanggal, Keterangan, dan Jumlah');
      return;
    }

    if (isNaN(Number(jumlah)) || Number(jumlah) <= 0) {
      Alert.alert('Validasi', 'Jumlah harus berupa angka lebih dari 0');
      return;
    }

    setSubmitting(true);
    const token = (await AsyncStorage.getItem('user_token')) || (await AsyncStorage.getItem('userToken')) || '';

    const userRaw = await AsyncStorage.getItem('user_data');
    let userObj: any = null;
    try { userObj = userRaw ? JSON.parse(userRaw) : null; } catch(e) { userObj = null; }

    // Standard payload format that backend expects
    const createUpdatePayload = { tgl: tanggal, jmluang: Number(jumlah), ket: keterangan };

    // If editing existing item -> try update endpoints
    if (existing) {
      const id = existing.id || existing.notrans || existing.no || null;
      if (!id) {
        Alert.alert('Gagal', 'ID data tidak ditemukan untuk edit');
        setSubmitting(false);
        return;
      }

      const updateEndpoints = [
        { method: 'PUT', url: `${ipAddress}/kasmasuk/${id}/edit` },
      ];

      try {
        let lastErr: any = null;
        for (const endpoint of updateEndpoints) {
          try {
            console.log(`Trying ${endpoint.method}`, endpoint.url, createUpdatePayload);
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

            console.log(`${endpoint.method}`, endpoint.url, 'status', res.status, 'body', txt);

            if (res.ok) {
              // Normalize updated item
              const updated = (data && data.data) || (data && data.updated) || data || createUpdatePayload;
              const norm = {
                id: id,
                notrans: existing.notrans || existing.no || updated.notrans || updated.notrans_2210018 || `notrans_${Date.now()}`,
                tanggal: updated.tanggal || updated.tanggal_2210018 || createUpdatePayload.tgl,
                keterangan: updated.keterangan || updated.keterangan_2210018 || createUpdatePayload.ket,
                jumlahuang: updated.jmluang || updated.jumlahuang || updated.jumlahuang_2210018 || createUpdatePayload.jmluang,
                raw: updated,
              };
              Alert.alert('Berhasil', 'Data kas masuk berhasil diperbarui', [
                {
                  text: 'OK',
                  onPress: () => {
                    try {
                      navigation.navigate({ name: 'MasukUangPage', params: { updatedItem: norm }, merge: true } as any);
                    } catch (e) {}
                  },
                },
              ]);
              return;
            } else if (res.status === 404 || res.status === 405) {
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

    // Create new item - send fields expected by backend (tgl, jmluang, ket)
    const createPayload = { tgl: tanggal, jmluang: Number(jumlah), ket: keterangan };
    
    // Try PUT first (per server response), then POST alternatives
    const endpoints = [
      { method: 'POST', url: `${ipAddress}/kasmasuk` },
      { method: 'POST', url: `${ipAddress}/kasmasuk/create` },
    ];

    try {
      let lastError: any = null;
      for (const endpoint of endpoints) {
        try {
          console.log(`Trying ${endpoint.method}`, endpoint.url, createPayload);
          const response = await fetch(endpoint.url, {
            method: endpoint.method,
            headers: {
              Accept: 'application/json',
              'Content-Type': 'application/json',
              Authorization: token ? `Bearer ${token}` : '',
            },
            body: JSON.stringify(createPayload),
          });

          const text = await response.text();
          let data: any = null;
          try {
            data = JSON.parse(text);
          } catch (e) {
            data = null;
          }

          // Detailed verification: expect HTTP 201/200 and response.data with created record
          console.log(`${endpoint.method}`, endpoint.url, 'status', response.status, 'body', text);
          const created = (data && data.data) || (data && data.created) || data || null;
          if ((response.status === 201 || response.status === 200) && created && (created.id || created.notrans || created.notrans_2210018)) {
            const norm = {
              id: created.id || created.id_2210018 || created.notrans || created.notrans_2210018 || `local_${Date.now()}`,
              notrans: created.notrans || created.notrans_2210018 || created.no || payload.notrans_2210018 || `notrans_${Date.now()}`,
              tanggal: created.tanggal || created.tanggal_2210018 || created.created_at || createPayload.tgl,
              keterangan: created.keterangan || created.keterangan_2210018 || createPayload.ket,
              jumlahuang: created.jmluang || created.jumlahuang || created.jumlahuang_2210018 || createPayload.jmluang,
              raw: created,
            };
            Alert.alert('Berhasil', 'Data kas masuk berhasil ditambahkan', [
              {
                text: 'OK',
                onPress: () => {
                  try {
                    navigation.navigate({ name: 'MasukUangPage', params: { newItem: norm }, merge: true } as any);
                  } catch (e) {
                    // ignore
                  }
                },
              },
            ]);
            return;
          } else if (response.ok && created && (created.notrans || created.notrans_2210018)) {
            // Some APIs may return 200 with created data
            const norm = {
              id: created.id || created.id_2210018 || created.notrans || created.notrans_2210018 || `local_${Date.now()}`,
              notrans: created.notrans || created.notrans_2210018 || created.no || payload.notrans_2210018 || `notrans_${Date.now()}`,
              tanggal: created.tanggal || created.tanggal_2210018 || created.created_at || createPayload.tgl,
              keterangan: created.keterangan || created.keterangan_2210018 || createPayload.ket,
              jumlahuang: created.jmluang || created.jumlahuang || created.jumlahuang_2210018 || createPayload.jmluang,
              raw: created,
            };
            Alert.alert('Berhasil', 'Data kas masuk berhasil ditambahkan', [
              {
                text: 'OK',
                onPress: () => {
                  try {
                    navigation.navigate({ name: 'MasukUangPage', params: { newItem: norm }, merge: true } as any);
                  } catch (e) {}
                },
              },
            ]);
            return;
          } else if (response.status === 404 || (response.status >= 400 && response.status < 500 && endpoint.method === 'POST')) {
            // 404 or method not allowed (405) -> try next endpoint
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, body: text };
            continue;
          } else if (response.status === 405) {
            // Method not allowed -> skip this endpoint and try next
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, body: text };
            continue;
          } else {
            // Treat as failure: show server message
            const message = (data && (data.message || data.msg)) || text || `Request failed with status ${response.status}`;
            console.warn(`Create failed on ${endpoint.method} ${endpoint.url}`, { status: response.status, message, data });
            // Try next endpoint instead of alerting immediately
            lastError = { endpoint: endpoint.url, method: endpoint.method, status: response.status, message };
            continue;
          }
        } catch (err) {
          lastError = err;
          // try next endpoint
          continue;
        }
      }

      // If we get here, all endpoints failed
      console.error('All endpoints failed', lastError);
      Alert.alert('Gagal', `Semua endpoint create gagal. Terakhir: ${lastError?.body || lastError?.message || lastError}`);
    } catch (e) {
      Alert.alert('Error', 'Terjadi kesalahan jaringan');
      console.error(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Tambah Kas Masuk" />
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
  button: { backgroundColor: '#2596be', padding: 12, borderRadius: 8, marginTop: 20, alignItems: 'center' },
  buttonText: { color: 'white', fontWeight: '600' },
});