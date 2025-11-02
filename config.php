<?php
// Database configuration for Hostinger backend.
// Update these variables with your database credentials.

$host = 'localhost';       // Database host (usually localhost)
$db   = 'vaibwork_db';     // Database name (create this in Hostinger's MySQL manager)
$user = 'db_user';         // Database username
$pass = 'db_password';     // Database password
$charset = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['error' => $e->getMessage()]);
    exit;
}
?>