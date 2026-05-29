import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';

import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { Code, Function, LayerVersion, Runtime } from 'aws-cdk-lib/aws-lambda';
import { Duration, RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { LambdaIntegration, RestApi } from 'aws-cdk-lib/aws-apigateway';

import { Construct } from 'constructs';
import { join } from 'path';

export class AwsCdkThumbnailGenStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const table = new Table(this, 'thumbnail-table', {
      partitionKey: { name: 'id', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const handler = new Function(this, 'handler-function-resizeImg', {
      runtime: Runtime.PYTHON_3_10,
      timeout: Duration.seconds(20),
      handler: 'app.s3_thumbnail_gen',
      code: Code.fromAsset(join(__dirname, '../lambdas'), {
        exclude: ['.venv', '__pycache__', '*.pyc', 'requirements.txt'],
      }),
      layers: [LayerVersion.fromLayerVersionArn(
        this,
        'PIL',
        'arn:aws:lambda:us-west-2:770693421928:layer:Klayers-p310-Pillow:14')
      ],
      environment: {
        MY_TABLE: table.tableName,
        REGION_NAME: 'us-west-2',
        THUMBNAIL_SIZE: "128",
      },
    });

    // Grant the Lambda function read/write permissions to the DynamoDB table
    table.grantReadWriteData(handler);

    const handlerListThumbnails = new Function(this, 'handler-function-listThumbnails', {
      runtime: Runtime.PYTHON_3_10,
      handler: 'app.s3_get_thumbnail_urls',
      timeout: Duration.seconds(20),
      memorySize: 512,
      code: Code.fromAsset(join(__dirname, '../lambdas'), {
        exclude: ['.venv', '__pycache__', '*.pyc', 'requirements.txt'],
      }),
      layers: [LayerVersion.fromLayerVersionArn(
        this,
        'PIL-2',
        'arn:aws:lambda:us-west-2:770693421928:layer:Klayers-p310-Pillow:14')
      ],
      environment: {
        MY_TABLE: table.tableName,
        REGION_NAME: 'us-west-2',
        THUMBNAIL_SIZE: "128",
      },
    });
    table.grantReadData(handlerListThumbnails);

    const s3bucket = new s3.Bucket(this, 'photo-bucket', {
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Grant the Lambda function read/write permissions to the S3 bucket
    s3bucket.grantReadWrite(handler);

    // Set up an event notification to trigger the Lambda function when a new object is created in the S3 bucket
    s3bucket.addEventNotification(s3.EventType.OBJECT_CREATED, new s3n.LambdaDestination(handler));

    handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['s3:*'],
        resources: ['*'],
      })
    );

    // Create the REST API for listing thumbnail URLs
    const thumbApi = new RestApi(this, 'thumbnail-api', {
      description: 'API for listing thumbnail URLs',
    });

    // Lambda integration for the GET /thumbnails endpoint
    const handlerApiIntegration = new LambdaIntegration(handlerListThumbnails, {
      requestTemplates: { 'application/json': '{ "statusCode": "200" }' },
    });

    const mainPath = thumbApi.root.addResource('images');
    mainPath.addMethod('GET', handlerApiIntegration);
  }
}
