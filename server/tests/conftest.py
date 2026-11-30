import os
import sys
import tempfile
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
os.chdir(tempfile.mkdtemp(prefix="church-tests-"))
os.environ["ENVIRONMENT"] = "test"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-that-is-definitely-long-enough-123"
os.environ["AWS_REGION"] = "us-east-1"
os.environ["AWS_ACCESS_KEY_ID"] = "testing"
os.environ["AWS_SECRET_ACCESS_KEY"] = "testing"
os.environ["DYNAMODB_TABLE_PREFIX"] = "test_"
for key in ("DYNAMODB_ENDPOINT_URL", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "BOOTSTRAP_ADMIN_MOBILE", "BOOTSTRAP_ADMIN_PASSWORD"):
    os.environ.pop(key, None)

sys.path.insert(0, str(SERVER_DIR))

import pytest
from moto import mock_aws


@pytest.fixture()
def aws():
    with mock_aws():
        yield


@pytest.fixture()
def db(aws):
    from config import database
    from config.settings import settings

    client = database.build_client()
    database.ensure_tables_sync(client, settings.DYNAMODB_TABLE_PREFIX)
    database._state.db = database.Database(client, settings.DYNAMODB_TABLE_PREFIX)
    yield database._state.db
    database._state.db = None
