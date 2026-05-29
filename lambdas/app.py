from datetime import datetime
import json
from urllib.parse import unquote_plus

import boto3
from io import BytesIO
from PIL import Image, ImageOps
import os
import uuid

s3 = boto3.client('s3')
size = int(os.getenv('THUMBNAIL_SIZE', '128'))
dynamodb = boto3.resource('dynamodb', region_name=os.getenv('REGION_NAME'))

def get_s3_image(bucket_name, object_key):
    response = s3.get_object(Bucket=bucket_name, Key=object_key)
    image_data = response['Body'].read()
    image = Image.open(BytesIO(image_data))
    return image

def image_to_thumbnail(image):
    thumbnail_size = (size, size)
    thumbnail = ImageOps.fit(image, thumbnail_size, Image.LANCZOS)
    return thumbnail

def new_filename(object_key):
    key_split = object_key.rsplit('.', 1)
    return key_split[0] + "_thumbnail.jpg"

def upload_thumbnail_to_s3(bucket_name, thumbnail_key, thumbnail):
    out_thumbnail = BytesIO()

    thumbnail.save(out_thumbnail, format='JPEG')
    out_thumbnail.seek(0)

    response = s3.put_object(
        Bucket=bucket_name,
        Key=thumbnail_key,
        Body=out_thumbnail,
        ContentType='image/jpeg',
    )
    print("Response:::", response)
    url = s3.generate_presigned_url(
        'get_object',
        Params={'Bucket': bucket_name, 'Key': thumbnail_key},
        ExpiresIn=120,
    )

    return url

def s3_save_thumbnail_url_to_dynamodb(bucket_name, thumbnail_key, img_size):
    toint = float(img_size * .53) / 1_000
    s3_path = f's3://{bucket_name}/{thumbnail_key}'
    print("S3 Path:::", s3_path)
    table = dynamodb.Table(os.getenv('MY_TABLE'))
    response = table.put_item(
        Item={
            'id': str(uuid.uuid4()),
            'url': s3_path,
            'approxReducedSize': str(toint) + ' KB',
            'createdAt': str(int(datetime.now().timestamp())),
            'updatedAt': str(int(datetime.now().timestamp())),
        }
    )
    print("DynamoDB put_item response:::", response)


def s3_thumbnail_gen(event, context):
    print("Event:::", event)

    bucket_name = event['Records'][0]['s3']['bucket']['name']
    object_key = unquote_plus(event['Records'][0]['s3']['object']['key'])
    image_size = event['Records'][0]['s3']['object']['size']

    if (not object_key.endswith("_thumbnail.jpg")):
        # get the image from S3
        image = get_s3_image(bucket_name, object_key)

        # resize the image to a thumbnail
        thumbnail = image_to_thumbnail(image)

        # get the new filename
        thumbnail_key = new_filename(object_key)

        # upload the thumbnail back to S3
        url = upload_thumbnail_to_s3(bucket_name, thumbnail_key, thumbnail)
        print("Image:::", url)

        # save image url to DynamoDB
        s3_save_thumbnail_url_to_dynamodb(bucket_name=bucket_name, thumbnail_key=thumbnail_key, img_size=image_size)

        return url
    
def s3_get_thumbnail_urls(event, context):
    table = dynamodb.Table(os.getenv('MY_TABLE'))
    response = table.scan()
    data = response.get('Items', [])
    
    while 'LastEvaluatedKey' in response:
        response = table.scan(ExclusiveStartKey=response['LastEvaluatedKey'])
        data.extend(response.get('Items', []))

    return {
        'statusCode': 200,
        'headers': {
            'Content-Type': 'application/json'
        },
        'body': json.dumps(data)
    }