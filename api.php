<?php
// Simple REST API for VAIBWORK CRM. This script receives requests from
// the front-end and performs CRUD operations on JSON-encoded rows in
// MySQL tables. Each table corresponds to a data entity (services,
// vendors, clients, etc.). The schema and tables should be created
// using the provided schema.sql file.

header('Content-Type: application/json');
require __DIR__ . '/config.php';

// Helper to output error as JSON and stop execution
function error_response($message, $code = 400) {
    http_response_code($code);
    echo json_encode(['error' => $message]);
    exit;
}

// Sanitize entity/table name to prevent SQL injection
function sanitize_entity($entity) {
    return preg_replace('/[^a-z_]/i', '', $entity);
}

$entity = isset($_GET['entity']) ? sanitize_entity($_GET['entity']) : null;
$action = isset($_GET['action']) ? $_GET['action'] : null;

if (!$entity || !$action) {
    error_response('Missing entity or action');
}

// Allowed tables list to avoid arbitrary table access. Update this list
// if you add new tables.
$allowed_tables = [
    'services', 'vendors', 'clients', 'meetings', 'company_profile',
    'quotations', 'invoices', 'expenses', 'payments', 'sales',
    'lenders', 'settings'
];

if (!in_array($entity, $allowed_tables)) {
    error_response('Invalid entity');
}

switch ($action) {
    case 'list':
        $stmt = $pdo->prepare("SELECT id, data FROM $entity");
        $stmt->execute();
        $rows = $stmt->fetchAll();
        $result = [];
        foreach ($rows as $row) {
            $item = json_decode($row['data'], true);
            if (is_array($item)) {
                $item['id'] = $row['id'];
            }
            $result[] = $item;
        }
        echo json_encode($result);
        break;

    case 'get':
        $id = isset($_GET['id']) ? $_GET['id'] : '';
        $stmt = $pdo->prepare("SELECT id, data FROM $entity WHERE id = ?");
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        if ($row) {
            $item = json_decode($row['data'], true);
            if (is_array($item)) {
                $item['id'] = $row['id'];
            }
            echo json_encode($item);
        } else {
            echo json_encode(null);
        }
        break;

    case 'create':
        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            error_response('Invalid JSON body');
        }
        $id = isset($input['id']) ? $input['id'] : uniqid();
        $input['id'] = $id;
        $dataJson = json_encode($input);
        $stmt = $pdo->prepare("INSERT INTO $entity (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)");
        $stmt->execute([$id, $dataJson]);
        echo json_encode(['success' => true, 'id' => $id]);
        break;

    case 'update':
        $id = isset($_GET['id']) ? $_GET['id'] : '';
        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            error_response('Invalid JSON body');
        }
        // Fetch existing row
        $stmt = $pdo->prepare("SELECT data FROM $entity WHERE id = ?");
        $stmt->execute([$id]);
        $row = $stmt->fetch();
        $existing = $row ? json_decode($row['data'], true) : [];
        if (!is_array($existing)) {
            $existing = [];
        }
        $merged = array_merge($existing, $input);
        $merged['id'] = $id;
        $dataJson = json_encode($merged);
        $stmt = $pdo->prepare("INSERT INTO $entity (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)");
        $stmt->execute([$id, $dataJson]);
        echo json_encode(['success' => true]);
        break;

    case 'delete':
        $id = isset($_GET['id']) ? $_GET['id'] : '';
        $stmt = $pdo->prepare("DELETE FROM $entity WHERE id = ?");
        $stmt->execute([$id]);
        echo json_encode(['success' => true]);
        break;

    default:
        error_response('Invalid action');
}
?>