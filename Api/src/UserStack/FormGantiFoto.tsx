import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Alert,
    ToastAndroid,
    ActivityIndicator,
    Image,
} from 'react-native';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { Button } from 'react-native-elements';
import Icon from 'react-native-vector-icons/Ionicons';
import { ipAddress } from '../../IpPublic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'react-native-linear-gradient';


export default function FormGantiFoto({ navigation }: { navigation: any }) {
    const [loadingButton, setLoadingButton] = useState(false);
    const [pic, setPic] = useState<string | null>(null);
    const [uriImage, setUriImage] = useState<string | undefined>();
    const [typeImage, setTypeImage] = useState<string | undefined>();
    const [fileNameImage, setFileNameImage] = useState<string | undefined>();

    const setToastPesan = (pesan: string) => {
        ToastAndroid.showWithGravity(pesan, ToastAndroid.SHORT, ToastAndroid.CENTER);
    };

    const ambilDariKamera = async () => {
        try {
            const result = await launchCamera({
                mediaType: 'photo',
                includeBase64: false,
            });

            if (result.didCancel) {
                setToastPesan('Gambar batal dipilih');
            } else if (result.errorCode === 'permission') {
                setToastPesan('Tidak ada izin');
            } else if (result.errorCode === 'others') {
                setToastPesan(result.errorMessage || 'Terjadi kesalahan');
            } else if (result.assets && result.assets[0] && result.assets[0].fileSize && result.assets[0].fileSize > 5242880) {
                setToastPesan('Ukuran gambar terlalu besar');
            } else if (result.assets && result.assets[0]) {
                setPic(result.assets[0].uri || null);
                setUriImage(result.assets[0].uri);
                setTypeImage(result.assets[0].type);
                setFileNameImage(result.assets[0].fileName);
            }

            console.log(result);
        } catch (error) {
            setToastPesan('Terjadi kesalahan saat mengambil gambar');
        }
    };

    const pilihDariGaleri = async () => {
        try {
            const result = await launchImageLibrary({
                mediaType: 'photo',
                includeBase64: false,
            });

            if (result.didCancel) {
                setToastPesan('Gambar batal dipilih');
            } else if (result.errorCode === 'permission') {
                setToastPesan('Tidak ada izin');
            } else if (result.errorCode === 'others') {
                setToastPesan(result.errorMessage || 'Terjadi kesalahan');
            } else if (result.assets && result.assets[0] && result.assets[0].fileSize && result.assets[0].fileSize > 5242880) {
                setToastPesan('Ukuran gambar terlalu besar');
            } else if (result.assets && result.assets[0]) {
                setPic(result.assets[0].uri || null);
                setUriImage(result.assets[0].uri);
                setTypeImage(result.assets[0].type);
                setFileNameImage(result.assets[0].fileName);
            }
        } catch (error) {
            setToastPesan('Terjadi kesalahan saat memilih gambar');
        }
    };

    const uploadImageToApi = async () => {
        if (pic == null || pic == '') {
            setToastPesan('Pilih gambar terlebih dahulu');
            return;
        }

        setLoadingButton(true);

        try {
            const token = await AsyncStorage.getItem('user_token');

            if (!token) {
                setToastPesan('Token tidak ditemukan. Silakan login kembali');
                setLoadingButton(false);
                return;
            }

            // Normalize URI for Android - remove file:// prefix if present
            let normalizedUri = uriImage;
            if (normalizedUri && normalizedUri.startsWith('file://')) {
                normalizedUri = normalizedUri;
            }

            // Create FormData
            const formData = new FormData();

            // Append photo with proper format for React Native
            formData.append('photo', {
                uri: normalizedUri,
                type: typeImage || 'image/jpeg',
                name: fileNameImage || `photo_${Date.now()}.jpg`,
            } as any);

            console.log('=== Upload Debug Info ===');
            console.log('Original URI:', uriImage);
            console.log('Normalized URI:', normalizedUri);
            console.log('Type:', typeImage);
            console.log('Filename:', fileNameImage);
            console.log('API Endpoint:', `${ipAddress}/update-photo`);
            console.log('Token exists:', !!token);

            const response = await fetch(`${ipAddress}/update-photo`, {
                method: 'POST',
                body: formData,
                headers: {
                    'Accept': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    // Content-Type will be set automatically by FormData
                },
            });

            console.log('Response status:', response.status);
            console.log('Response headers:', response.headers);

            // Try to parse response
            let res;
            const responseText = await response.text();
            console.log('Response text:', responseText);

            try {
                res = JSON.parse(responseText);
            } catch (parseError) {
                console.error('JSON parse error:', parseError);
                setToastPesan('Server mengembalikan response yang tidak valid');
                setLoadingButton(false);
                return;
            }

            console.log('Parsed response:', res);

            if (!response.ok) {
                const errorMsg = res.message || res.error || 'Gagal mengupload gambar';
                console.error('Upload failed:', errorMsg);
                console.error('Full response:', res);
                Alert.alert('Gagal Upload', errorMsg);
                setLoadingButton(false);
                return;
            }

            setToastPesan(res.message || 'Foto berhasil diupload');

            // Log full response for debugging
            console.log('Upload parsed response:', res);

            // Extract avatar path from response (handle arbitrary keys like 'photo2210018' or nested shapes)
            try {
                const extractAvatar = (obj: any): string | null => {
                    if (!obj) return null;
                    if (typeof obj === 'string') {
                        const s = obj as string;
                        // heuristics: look for storage path, photos folder, or image extension
                        if (s.includes('/storage/') || s.includes('/photos/') || s.match(/\.(jpg|jpeg|png|gif)$/i)) {
                            return s;
                        }
                        return null;
                    }
                    if (typeof obj === 'object') {
                        for (const key of Object.keys(obj)) {
                            const val = obj[key];
                            const result = extractAvatar(val);
                            if (result) return result;
                        }
                    }
                    return null;
                };

                let newAvatar: string | null = null;
                // check common explicit fields first
                const explicitFields = [
                    res?.user?.avatar,
                    res?.data?.user?.avatar,
                    res?.data?.avatar,
                    res?.avatar,
                    res?.avatar_path,
                    res?.path,
                    res?.file,
                    res?.image,
                ];
                for (const f of explicitFields) {
                    if (typeof f === 'string' && f) {
                        newAvatar = f;
                        break;
                    }
                }

                // if still not found, scan entire response for a path-like string
                if (!newAvatar) {
                    newAvatar = extractAvatar(res);
                }

                if (newAvatar) {
                    // Normalize: ensure leading slash for relative paths
                    if (!newAvatar.startsWith('/')) {
                        // keep as-is if absolute URL, otherwise add leading slash
                        if (!newAvatar.startsWith('http')) newAvatar = '/' + newAvatar;
                    }

                    const stored = await AsyncStorage.getItem('user_data');
                    if (stored) {
                        const parsed = JSON.parse(stored);
                        parsed.avatar = newAvatar;
                        await AsyncStorage.setItem('user_data', JSON.stringify(parsed));
                        console.log('Local user_data updated with new avatar:', newAvatar);
                    } else {
                        const minimal = { avatar: newAvatar };
                        await AsyncStorage.setItem('user_data', JSON.stringify(minimal));
                        console.log('Created new local user_data with avatar:', newAvatar);
                    }

                    // Persist a separate per-user override so avatar stays visible across logout/login until server confirms
                    try {
                        const stored = await AsyncStorage.getItem('user_data');
                        let userKey = 'uploaded_avatar';
                        if (stored) {
                            try {
                                const parsed = JSON.parse(stored);
                                const uid = parsed?.id || parsed?.email || parsed?.name || 'unknown';
                                userKey = `uploaded_avatar_${uid}`;
                            } catch (e) {
                                // ignore
                            }
                        }
                        await AsyncStorage.setItem(userKey, newAvatar);
                        // Also keep legacy key for backward compatibility
                        await AsyncStorage.setItem('uploaded_avatar', newAvatar);
                        console.log('Saved uploaded_avatar override under keys:', userKey, 'and uploaded_avatar');
                    } catch (e) {
                        console.warn('Failed to save uploaded_avatar override:', e);
                    }
                } else {
                    console.warn('Upload response did not contain avatar path');
                }
            } catch (e) {
                console.warn('Failed to update local user_data with avatar:', e);
            }

            // Reset state
            setPic(null);
            setUriImage(undefined);
            setTypeImage(undefined);
            setFileNameImage(undefined);

            // Tunggu sebentar agar toast terlihat dan server selesai memproses
            // Lalu kembali ke UserScreen yang akan otomatis refresh via useFocusEffect
            setTimeout(() => {
                setLoadingButton(false);
                navigation.goBack();
            }, 1500);
        } catch (error: any) {
            console.error('=== Upload Error ===');
            console.error('Error type:', error.name);
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);

            let errorMessage = 'Gagal mengupload gambar';
            if (error.message.includes('Network')) {
                errorMessage = 'Koneksi jaringan bermasalah. Periksa internet Anda';
            } else if (error.message.includes('timeout')) {
                errorMessage = 'Upload timeout. Coba lagi';
            }

            setToastPesan(errorMessage);
            setLoadingButton(false);
        }
    };

    return (
        <LinearGradient colors={['#313647', '#435663']} style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => navigation.goBack()}
                >
                    <Icon name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Ganti Foto Profil</Text>
                <View style={{ width: 40 }} />
            </View>

            {/* Content */}
            <View style={styles.content}>
                <View style={styles.card}>
                    {/* Preview Image */}
                    <View style={styles.imagePreviewContainer}>
                        {pic ? (
                            <Image
                                source={{ uri: pic }}
                                style={styles.imagePreview}
                            />
                        ) : (
                            <View style={styles.placeholderContainer}>
                                <Icon name="image-outline" size={80} color="#CCC" />
                                <Text style={styles.placeholderText}>Belum ada gambar dipilih</Text>
                            </View>
                        )}
                    </View>

                    {/* Action Buttons */}
                    <TouchableOpacity
                        style={styles.button}
                        onPress={() => pilihDariGaleri()}
                        activeOpacity={0.8}
                    >
                        <Icon name="image-outline" size={24} color="white" />
                        <Text style={styles.buttonText}>Pilih dari Galeri</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.button}
                        onPress={() => ambilDariKamera()}
                        activeOpacity={0.8}
                    >
                        <Icon name="camera-outline" size={24} color="white" />
                        <Text style={styles.buttonText}>Ambil Foto</Text>
                    </TouchableOpacity>

                    {/* Upload Button */}
                    <TouchableOpacity
                        style={[
                            styles.uploadButton,
                            (!pic || loadingButton) && styles.uploadButtonDisabled
                        ]}
                        onPress={uploadImageToApi}
                        disabled={!pic || loadingButton}
                        activeOpacity={0.8}
                    >
                        {loadingButton ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <>
                                <Icon name="cloud-upload-outline" size={24} color="white" />
                                <Text style={styles.uploadButtonText}>Upload Foto</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 20,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#FFFFFF',
    },
    content: {
        flex: 1,
        paddingHorizontal: 20,
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 25,
        shadowColor: '#000',
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.3,
        shadowRadius: 4.65,
        elevation: 8,
    },
    imagePreviewContainer: {
        width: '100%',
        height: 300,
        borderRadius: 15,
        backgroundColor: '#F5F5F5',
        marginBottom: 25,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
    },
    imagePreview: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    placeholderContainer: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    placeholderText: {
        marginTop: 10,
        fontSize: 14,
        color: '#999',
    },
    button: {
        flexDirection: 'row',
        backgroundColor: '#2575fc',
        padding: 15,
        marginVertical: 8,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#2575fc',
        shadowOffset: {
            width: 0,
            height: 2,
        },
        shadowOpacity: 0.3,
        shadowRadius: 3,
        elevation: 4,
    },
    buttonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
        marginLeft: 10,
    },
    uploadButton: {
        flexDirection: 'row',
        backgroundColor: '#03ac3b',
        padding: 16,
        marginTop: 10,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#03ac3b',
        shadowOffset: {
            width: 0,
            height: 3,
        },
        shadowOpacity: 0.4,
        shadowRadius: 4,
        elevation: 6,
    },
    uploadButtonDisabled: {
        backgroundColor: '#CCC',
        shadowColor: '#999',
    },
    uploadButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 10,
    },
});