# DynamoDB Table for ToDo application with persistent storage
resource "aws_dynamodb_table" "todos_table" {
  name             = "todos-table-${var.environment}"
  billing_mode     = "PAY_PER_REQUEST"
  hash_key         = "id"
  stream_view_type = "NEW_AND_OLD_IMAGES"
  stream_enabled   = true

  attribute {
    name = "id"
    type = "S"
  }

  # Time-to-live for optional data expiration
  ttl {
    attribute_name = "expiration_time"
    enabled        = true
  }

  # Global Secondary Index for querying by user ID (optional)
  global_secondary_index {
    name            = "userId-index"
    hash_key        = "userId"
    projection_type = "ALL"
  }

  attribute {
    name = "userId"
    type = "S"
  }

  # Enable point-in-time recovery for data protection
  point_in_time_recovery {
    enabled = true
  }

  # Tags for organization and cost tracking
  tags = {
    Name        = "todos-table"
    Environment = var.environment
    ManagedBy   = "Terraform"
    Application = "ToDo-App"
  }

  depends_on = [aws_iam_role.dynamodb_access_role]
}

# IAM Role for EKS pods to access DynamoDB
resource "aws_iam_role" "dynamodb_access_role" {
  name = "eks-dynamodb-access-role-${var.environment}"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          AWS = "arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"
        }
      }
    ]
  })

  tags = {
    Environment = var.environment
  }
}

# IAM Policy for DynamoDB access
resource "aws_iam_role_policy" "dynamodb_policy" {
  name = "dynamodb-access-policy-${var.environment}"
  role = aws_iam_role.dynamodb_access_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:UpdateItem",
          "dynamodb:DeleteItem",
          "dynamodb:Query",
          "dynamodb:Scan",
          "dynamodb:GetRecords",
          "dynamodb:GetShardIterator",
          "dynamodb:DescribeStream",
          "dynamodb:ListStreams"
        ]
        Resource = [
          aws_dynamodb_table.todos_table.arn,
          "${aws_dynamodb_table.todos_table.arn}/index/*"
        ]
      }
    ]
  })
}

# Data source to get current AWS account ID
data "aws_caller_identity" "current" {}
