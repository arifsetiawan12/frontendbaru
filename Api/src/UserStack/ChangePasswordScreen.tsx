import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { Input, Button, Text } from 'react-native-elements';
import { ipAddress } from '../../IpPublic';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { UserStackParamList } from './StackUser';

type ChangePasswordNavProp = NativeStackNavigationProp<UserStackParamList, 'ChangePasswordScreen'>;

export default function ChangePasswordScreen() {
  const navigation = useNavigation<ChangePasswordNavProp>();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchUserData = async () => {
      const token = await AsyncStorage.getItem('user_token');
      if (!token) {
        Alert.alert('Error', 'Token tidak ditemukan');
        navigation.goBack();
        return;
      }
      try {
        const response = await fetch(`${ipAddress}/user`, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });

        // Cek content-type sebelum parse JSON
        const contentType = response.headers.get('content-type');
        let data: any;

        if (contentType && contentType.includes('application/json')) {
          data = await response.json();
        } else {
          const text = await response.text();
          console.log('Non-JSON response:', text);
          throw new Error('Server mengembalikan response yang tidak valid');
        }

        if (response.ok) {
          const user = data.user || data.data || data;
          setName(user.name || '');
          setEmail(user.email || '');
        } else {
          Alert.alert('Error', data.message || 'Failed to fetch user data');
        }
      } catch (error: any) {
        console.error('Fetch user error:', error);
        const errorMessage =
          error?.message || `An error occurred: ${error}`;
        Alert.alert('Error', errorMessage);
      }
    };
    fetchUserData();
  }, [navigation]);

  const handleUpdateUser = async () => {
    if (!name.trim() || !email.trim()) {
      Alert.alert('Error', 'Name dan Email harus diisi');
      return;
    }

    if (password && password !== passwordConfirmation) {
      Alert.alert('Error', 'Password and Confirm Password do not match');
      return;
    }

    setLoading(true);

    const token = await AsyncStorage.getItem('user_token');
    if (!token) {
      Alert.alert('Error', 'Token tidak ditemukan');
      setLoading(false);
      return;
    }

    try {
      const requestBody: any = {
        name: name.trim(),
        email: email.trim(),
      };

      // Hanya tambahkan password jika diisi
      if (password && password.trim()) {
        requestBody.password = password.trim();
        requestBody.password_confirmation = passwordConfirmation.trim();
      }

      const response = await fetch(`${ipAddress}/update-user`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestBody),
      });

      // Cek content-type sebelum parse JSON
      const contentType = response.headers.get('content-type');
      let data: any;

      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        const text = await response.text();
        console.log('Non-JSON response:', text);
        throw new Error('Server mengembalikan response yang tidak valid');
      }

      if (response.ok) {
        Alert.alert('Success', 'Data berhasil diupdate!', [
          {
            text: 'OK',
            onPress: () => {
              // Update stored user data
              const userData = {
                name: name.trim(),
                email: email.trim(),
              };
              AsyncStorage.setItem('user_data', JSON.stringify(userData));
              navigation.goBack();
            },
          },
        ]);
      } else {
        const errorMessage =
          data?.message ||
          data?.error ||
          (typeof data === 'string' ? data : 'Failed to update data');
        Alert.alert('Error', errorMessage);
      }
    } catch (error: any) {
      console.error('Update error:', error);
      const errorMessage =
        error?.message || `An error occurred: ${error}`;
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#6a11cb', '#2575fc']} style={styles.container}>
      <Text style={styles.title}>Update Akun</Text>
      <View style={styles.formContainer}>
        <Input
          label="Name"
          placeholder="Enter your name"
          value={name}
          onChangeText={setName}
          leftIcon={<Icon name="person" size={24} color="gray" />}
          containerStyle={styles.inputContainer}
        />
        <Input
          label="Email"
          placeholder="Enter your email"
          value={email}
          onChangeText={setEmail}
          leftIcon={<Icon name="mail" size={24} color="gray" />}
          containerStyle={styles.inputContainer}
        />
        <Input
          label="Password"
          placeholder="Enter your new password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          leftIcon={<Icon name="lock-closed" size={24} color="gray" />}
          containerStyle={styles.inputContainer}
        />
        <Input
          label="Confirm Password"
          placeholder="Confirm your new password"
          value={passwordConfirmation}
          onChangeText={setPasswordConfirmation}
          secureTextEntry
          leftIcon={<Icon name="lock-closed" size={24} color="gray" />}
          containerStyle={styles.inputContainer}
        />
        <Button
          title={loading ? <ActivityIndicator color="white" /> : 'Update Data'}
          onPress={handleUpdateUser}
          buttonStyle={styles.button}
          containerStyle={styles.buttonContainer}
        />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    color: 'white',
  },
  formContainer: {
    width: '100%',
    maxWidth: 400,
    padding: 10,
    backgroundColor: 'white',
    borderRadius: 10,
    elevation: 5,
  },
  inputContainer: {
    marginBottom: 15,
  },
  button: {
    backgroundColor: '#6a11cb',
    borderRadius: 5,
  },
  buttonContainer: {
    marginTop: 20,
  },
});

