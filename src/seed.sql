CREATE DATABASE IF NOT EXISTS acantaro_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE acantaro_db;

CREATE TABLE IF NOT EXISTS fincas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  titulo VARCHAR(120) NOT NULL,
  municipio VARCHAR(120) NOT NULL,
  ciudad_key VARCHAR(60) NOT NULL,
  temporada VARCHAR(30) NOT NULL,
  noches INT NOT NULL,
  huespedes INT NOT NULL,
  disponibilidad VARCHAR(60) NOT NULL,
  total VARCHAR(30) NOT NULL,
  noche VARCHAR(30) NOT NULL,
  lat DECIMAL(9, 6) NOT NULL,
  lon DECIMAL(9, 6) NOT NULL,
  img VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS reservas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  finca_id INT NULL,
  nombre_cliente VARCHAR(120) NOT NULL,
  correo VARCHAR(120) NOT NULL,
  telefono VARCHAR(40) NULL,
  fecha_ingreso VARCHAR(60) NULL,
  huespedes INT NULL,
  notas TEXT NULL,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reserva_finca FOREIGN KEY (finca_id) REFERENCES fincas(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS pqrs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tipo_documento VARCHAR(30) NOT NULL,
  numero_documento VARCHAR(50) NOT NULL,
  numero_contacto VARCHAR(50) NOT NULL,
  comentario_opinion TEXT NOT NULL,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS asesorias (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre_completo VARCHAR(150) NOT NULL,
  telefono_whatsapp VARCHAR(50) NOT NULL,
  numero_huespedes INT NULL,
  municipio_preferido VARCHAR(120) NULL,
  presupuesto_noche VARCHAR(100) NULL,
  notas_requerimientos TEXT NULL,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO fincas (titulo, municipio, ciudad_key, temporada, noches, huespedes, disponibilidad, total, noche, lat, lon, img) VALUES
('Casa Vacacional Cauca Viejo', 'Parcelación - Cauca Viejo', 'cauca-viejo', 'noviembre', 3, 26, '15–18 Nov', '3.300.000', '1.100.000', 5.915800, -75.736400, '../img/casa_1.jpeg'),
('Finca El Mirador de Jardín', 'Vereda La Herrera - Jardín', 'jardin', 'noviembre', 2, 14, '22–24 Nov', '1.800.000', '900.000', 5.598600, -75.819400, '../img/casa_2.jpeg'),
('Villa del Lago Guatapé', 'Sector El Peñol - Guatapé', 'guatape', 'noviembre', 3, 18, '29 Nov–02 Dic', '2.700.000', '900.000', 6.232500, -75.158600, '../img/casa_3.jpeg'),
('Hacienda Colonial Santa Fe', 'Paso Real - Santa Fe de Antioquia', 'santa-fe', 'diciembre', 2, 22, '06–08 Dic', '2.400.000', '1.200.000', 6.556900, -75.828100, '../img/casa_4.jpeg'),
('Finca Cafetera Los Pinos', 'Alto de Minas - Fredonia', 'fredonia', 'diciembre', 3, 12, '12–15 Dic', '1.950.000', '650.000', 5.926100, -75.671400, '../img/casa_5.jpeg'),
('Quinta El Descanso', 'Llanogrande - Rionegro', 'rionegro', 'diciembre', 2, 16, '19–21 Dic', '2.100.000', '1.050.000', 6.126900, -75.421400, '../img/casa_6.jpeg'),
('Cabaña Bosque Nativo', 'Vereda Las Palmas - Envigado', 'envigado', 'diciembre', 2, 8, '26–28 Dic', '1.300.000', '650.000', 6.143600, -75.545300, '../img/casa_7.jpeg'),
('Finca La Ceiba Dorada', 'Puente de Occidente - Sopetrán', 'sopetran', 'enero', 3, 24, '02–05 Ene', '3.000.000', '1.000.000', 6.501700, -75.743300, '../img/casa_8.jpeg'),
('Refugio del Río', 'San Rafael - Oriente', 'san-rafael', 'enero', 2, 10, '09–11 Ene', '1.400.000', '700.000', 6.294400, -75.026900, '../img/casa_9.jpeg'),
('Casa Campestre El Retiro', 'Sector Fizebad - El Retiro', 'el-retiro', 'enero', 3, 15, '16–19 Ene', '2.550.000', '850.000', 6.060300, -75.502800, '../img/casa_10.jpeg'),
('Finca Sol y Guadua', 'San Jerónimo - Occidente', 'san-jeronimo', 'enero', 2, 20, '23–25 Ene', '1.900.000', '950.000', 6.443100, -75.728100, '../img/casa_11.jpeg'),
('Mirador de las Nubes', 'Santa Elena - Medellín', 'medellin', 'enero', 2, 12, '30 Ene–01 Feb', '1.500.000', '750.000', 6.210800, -75.499400, '../img/casa_12.jpeg');